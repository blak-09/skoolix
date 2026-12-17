import "server-only";
import { createHash } from "node:crypto";
import { AiVendorError, type PageImage } from "@/lib/ai/checker";
import { costPaise, type AiConfig } from "@/lib/ai/config";
import { buildResult, CheckRequest, type CheckResult, type FlagReason } from "@/lib/ai/schema";
import type { Db, Tx } from "@/server/db/types";
import type { FileStore } from "@/server/files";

/**
 * The background worker: takes queued copies, checks them with the AI and records the result.
 * It runs right after an upload and again from a scheduled call, so nothing waits on a person.
 *
 * It uses the system connection (no user), because no user is present. That is the one place
 * outside migrations that does: it only touches the job's own copy, and it logs numbers only.
 */
export type WorkerFlag = FlagReason | "cap_reached" | "ai_off" | "ai_unavailable" | "auto_off";

interface Job {
  id: string;
  org_id: string;
  kind: "homework" | "test";
  target_id: string;
  attempts: number;
}
interface Target {
  org_id: string;
  student_id: string;
  group_id: string;
  subject_id: string;
  subject: string;
  answer_key: unknown;
  check_mode: string | null;
  assignment_id: string | null;
}
interface Settings {
  monthly_cap_paise: number;
  student_daily_cap: number;
  confidence_threshold: string;
  completeness_threshold: string;
  auto_subject_ids: string[];
}

const MAX_ATTEMPTS = 4;

export async function processJobs(db: Db, cfg: AiConfig | null, store: FileStore, opts: { limit?: number; log?: (l: Record<string, unknown>) => void } = {}): Promise<number> {
  const log = opts.log ?? ((l) => console.info(JSON.stringify(l)));
  let done = 0;
  for (let i = 0; i < (opts.limit ?? 10); i++) {
    const job = await claim(db);
    if (!job) break;
    try {
      await runJob(db, cfg, store, job, log);
      done++;
    } catch (e) {
      const retry = e instanceof AiVendorError && e.reason !== "rejected" && job.attempts < MAX_ATTEMPTS;
      log({ event: "ai_job_error", kind: job.kind, attempt: job.attempts, retry, reason: e instanceof AiVendorError ? e.reason : "unexpected" });
      if (retry) {
        // Back off 2, 4, 8 minutes, then give up and hand it to the teacher.
        await db.asSystem((tx) => tx.query(`update private.ai_jobs set status = 'queued', locked_at = null, run_after = now() + make_interval(mins => $2), last_error = $3 where id = $1`, [job.id, 2 ** job.attempts, "vendor"]));
      } else {
        await db.asSystem(async (tx) => {
          await toTeacher(tx, job, ["ai_unavailable"]);
          await tx.query("update private.ai_jobs set status = 'failed', locked_at = null, last_error = $2 where id = $1", [job.id, e instanceof AiVendorError ? e.reason : "unexpected"]);
        });
      }
    }
  }
  return done;
}

async function claim(db: Db): Promise<Job | null> {
  const [job] = await db.asSystem((tx) =>
    tx.query<Job>(
      `update private.ai_jobs set status = 'running', locked_at = now(), attempts = attempts + 1
       where id = (
         select id from private.ai_jobs
         where (status = 'queued' and run_after <= now()) or (status = 'running' and locked_at < now() - interval '5 minutes')
         order by created_at limit 1 for update skip locked)
       returning id, org_id, kind, target_id, attempts`,
    ),
  );
  return job ?? null;
}

async function runJob(db: Db, cfg: AiConfig | null, store: FileStore, job: Job, log: (l: Record<string, unknown>) => void) {
  const { target, files, settings } = await db.asSystem(async (tx) => {
    const [target] = await tx.query<Target>(
      job.kind === "homework"
        ? `select s.org_id, s.student_id, s.group_id, a.subject_id, sub.name as subject, a.answer_key, a.check_mode, a.id as assignment_id
           from public.homework_submissions s join public.homework_assignments a on a.id = s.assignment_id
           join public.subjects sub on sub.id = a.subject_id where s.id = $1 and s.status = 'checking'`
        : `select c.org_id, c.student_id, c.group_id, t.subject_id, sub.name as subject, t.answer_key, null as check_mode, null as assignment_id
           from public.test_copies c join public.tests t on t.id = c.test_id
           join public.subjects sub on sub.id = t.subject_id where c.id = $1 and c.status = 'checking'`,
      [job.target_id],
    );
    const files = await tx.query<{ storage_path: string; mime: PageImage["mime"]; sha256: string }>(
      `select storage_path, mime, sha256 from public.copy_files where ${job.kind === "homework" ? "submission_id" : "test_copy_id"} = $1 order by page_no`,
      [job.target_id],
    );
    const [settings] = await tx.query<Settings>("select * from public.ai_settings where org_id = $1", [job.org_id]);
    return { target, files, settings };
  });
  if (!target || files.length === 0) {
    // The copy was changed or removed meanwhile: nothing to do.
    await db.asSystem((tx) => tx.query("update private.ai_jobs set status = 'done', locked_at = null where id = $1", [job.id]));
    return;
  }

  const req = CheckRequest.safeParse({ kind: job.kind, subject: target.subject, locale: "en", key: target.answer_key });
  if (!req.success) return finishWithoutAi(db, job, ["invalid_output"]);
  if (!cfg) return finishWithoutAi(db, job, ["ai_off"]);

  // Caps (CLAUDE.md 8): when hit, no AI call; the copy goes to the teacher and the admin can see why.
  const [{ month, today }] = await db.asSystem((tx) =>
    tx.query<{ month: string; today: number }>(
      `select coalesce((select sum(cost_paise) from public.ai_usage where org_id = $1 and created_at >= date_trunc('month', now())), 0) as month,
              (select count(*)::int from public.ai_usage where student_id = $2 and created_at >= date_trunc('day', now())) as today`,
      [job.org_id, target.student_id],
    ),
  );
  if (Number(month) >= settings.monthly_cap_paise || today >= settings.student_daily_cap) {
    log({ event: "ai_cap_reached", kind: job.kind, which: Number(month) >= settings.monthly_cap_paise ? "org_monthly" : "student_daily" });
    return finishWithoutAi(db, job, ["cap_reached"]);
  }

  // Never re-check an unchanged copy: same student, same homework, same photos → same result.
  const fingerprint = createHash("sha256").update(files.map((f) => f.sha256).join(",")).digest("hex");
  const cached = job.kind === "homework" ? await findCached(db, target, job.target_id, files.map((f) => f.sha256)) : null;

  let result: CheckResult;
  if (cached) {
    result = { ...cached, costPaise: 0 };
  } else {
    const pages: PageImage[] = [];
    for (const f of files) pages.push({ mime: f.mime, data: await store.get(f.storage_path) });
    const raw = await cfg.checker.check(req.data, pages);
    const paise = costPaise(cfg, raw.inputTokens, raw.outputTokens);
    result = buildResult(raw.raw, req.data, { model: raw.model, costPaise: paise }, { confidence: Number(settings.confidence_threshold), completeness: Number(settings.completeness_threshold) });
    await db.asSystem((tx) =>
      tx.query("insert into public.ai_usage (org_id, student_id, kind, model, input_tokens, output_tokens, cost_paise) values ($1, $2, $3, $4, $5, $6, $7)", [
        job.org_id, target.student_id, job.kind, raw.model, raw.inputTokens, raw.outputTokens, paise,
      ]),
    );
  }

  await db.asSystem(async (tx) => {
    await tx.query(
      `insert into public.ai_results (org_id, submission_id, test_copy_id, group_id, student_id, result, confidence, completeness, total, model, cost_paise)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        job.org_id, job.kind === "homework" ? job.target_id : null, job.kind === "test" ? job.target_id : null, target.group_id, target.student_id,
        JSON.stringify({ ...result, fingerprint }), result.confidence, result.completeness, result.total, result.model, result.costPaise,
      ],
    );
    if (job.kind === "homework") {
      const auto = result.status === "checked" && settings.auto_subject_ids.includes(target.subject_id);
      if (auto) {
        // Auto mode: shown to the family as "checked with AI help". The teacher can still change it.
        await tx.query(
          `insert into public.reviews (org_id, submission_id, group_id, student_id, marks, total, feedback, source)
           values ($1, $2, $3, $4, $5, $6, $7, 'ai')`,
          [job.org_id, job.target_id, target.group_id, target.student_id, JSON.stringify(result.questions.map((q) => ({ no: q.no, marks: q.marks, max: q.max }))), result.total, result.feedback],
        );
        await tx.query("update public.homework_submissions set status = 'checked', checked_by_kind = 'ai', checked_at = now(), total = $2, flags = '{}' where id = $1", [job.target_id, result.total]);
      } else {
        // Confident but auto mode is not on for this subject yet: ready for one-tap approval.
        const flags: WorkerFlag[] = result.flags.length ? result.flags : ["auto_off"];
        await tx.query("update public.homework_submissions set status = 'needs_teacher', flags = $2 where id = $1", [job.target_id, flags]);
      }
    } else {
      await tx.query("update public.test_copies set status = $2, flags = $3 where id = $1", [job.target_id, result.flags.length ? "needs_teacher" : "suggested", result.flags]);
    }
    await tx.query("update private.ai_jobs set status = 'done', locked_at = null where id = $1", [job.id]);
  });
  log({ event: "ai_job_done", kind: job.kind, cached: Boolean(cached), costPaise: result.costPaise, status: result.status, flags: result.flags });
}

async function findCached(db: Db, target: Target, submissionId: string, shas: string[]): Promise<CheckResult | null> {
  const rows = await db.asSystem((tx) =>
    tx.query<{ result: CheckResult; shas: string[] }>(
      `select r.result, array(select f.sha256 from public.copy_files f where f.submission_id = s.id order by f.page_no) as shas
       from public.homework_submissions s join public.ai_results r on r.submission_id = s.id
       where s.assignment_id = $1 and s.student_id = $2 and s.id <> $3
       order by r.created_at desc limit 5`,
      [target.assignment_id, target.student_id, submissionId],
    ),
  );
  const hit = rows.find((r) => r.shas.length === shas.length && r.shas.every((s, i) => s === shas[i]));
  return hit ? hit.result : null;
}

async function finishWithoutAi(db: Db, job: Job, flags: WorkerFlag[]) {
  await db.asSystem(async (tx) => {
    await toTeacher(tx, job, flags);
    await tx.query("update private.ai_jobs set status = 'done', locked_at = null where id = $1", [job.id]);
  });
}

async function toTeacher(tx: Tx, job: Job, flags: WorkerFlag[]) {
  if (job.kind === "homework") await tx.query("update public.homework_submissions set status = 'needs_teacher', flags = $2 where id = $1 and status = 'checking'", [job.target_id, flags]);
  else await tx.query("update public.test_copies set status = 'needs_teacher', flags = $2 where id = $1 and status = 'checking'", [job.target_id, flags]);
}
