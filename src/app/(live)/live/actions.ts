"use server";

import { norm } from "@/lib/ai/schema";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { inArea } from "@/server/area";
import { dbErrorKey, type ActionState } from "@/server/action-state";

/**
 * Teacher actions for the real screens. Each runs as the signed-in teacher inside their own
 * organisation (never one from the form); the database functions check everything again.
 */

const KeyLine = z.object({ chapter:z.string().trim().max(100).optional(), topic:z.string().trim().max(100).optional(), difficulty:z.enum(["Basic","Standard","Advanced"]).optional(), duration:z.coerce.number().int().min(1).max(720).optional(), examType:z.enum(["Weekly","Monthly","Term","Final","Practice"]).optional(), question:z.string().trim().max(300), rubric:z.string().trim().max(500).optional(), no: z.string().trim().min(1).max(8), answer: z.string().trim().min(1).max(500), marks: z.coerce.number().positive().max(100).multipleOf(0.5) });
const Key = z.array(KeyLine).min(1).max(40).refine(lines => {
  const ids = lines.map(line => norm(line.no));
  return ids.every(Boolean) && new Set(ids).size === ids.length;
});
const Uuid = z.string().uuid();

function readKey(form: FormData, exam = false) {
  if (form.get("generatedKey")==="yes" && form.get("confirmKey")!=="yes") return Key.safeParse([]);
  const topics = form.getAll("topic").map(String);
  const levels = form.getAll("difficulty").map(String);
  const questions = form.getAll("keyQuestion").map(String);
  const rubrics = form.getAll("keyRubric").map(String);
  const nos = form.getAll("keyNo").map(String);
  const answers = form.getAll("keyAnswer").map(String);
  const marks = form.getAll("keyMarks").map(String);
  return Key.safeParse(nos.map((no, i) => ({ no, chapter:form.get("chapter") || undefined, topic:topics[i] || undefined, difficulty:levels[i] || undefined, examType:exam ? form.get("examType") || undefined : undefined, duration:exam ? form.get("duration") || undefined : undefined, question: questions[i] ?? "", rubric: exam ? rubrics[i] : undefined, answer: answers[i] ?? "", marks: marks[i] ?? "" })));
}

const NewWork = z.object({
  pair: z.string().regex(/^[0-9a-f-]{36}:[0-9a-f-]{36}$/),
  title: z.string().trim().min(1).max(120),
  date: z.iso.date(),
  time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  instructions: z.string().trim().max(2000).optional(),
  checkMode: z.enum(["ai_auto", "teacher_only"]).optional(),
});

export async function postHomework(_prev: ActionState, form: FormData): Promise<ActionState> {
  const base = NewWork.safeParse(Object.fromEntries(["pair", "title", "date", "time", "checkMode", "instructions"].map((k) => [k, form.get(k) ?? undefined])));
  const key = readKey(form);
  if (!base.success) return { message: "fillAll" };
  if (!key.success) return { message: "keyInvalid" };
  const [groupId, subjectId] = base.data.pair.split(":");
  let id: string;
  try {
    id = await inArea("teacher", async (tx, ctx) => {
      // Due time is India time (IST, UTC+05:30).
      const [row] = await tx.query<{ id: string }>(
        `insert into public.homework_assignments (org_id, group_id, subject_id, title, due_at, answer_key, check_mode, instructions, created_by)
         values ($1, $2, $3, $4, ($5 || ' ' || $6 || ':00+05:30')::timestamptz, $7, $8, $9, auth.uid()) returning id`,
        [ctx.org.org_id, groupId, subjectId, base.data.title, base.data.date, base.data.time ?? "20:00", JSON.stringify(key.data), base.data.checkMode === "ai_auto" ? "ai_auto" : "teacher_only", base.data.instructions ?? ""],
      );
      return row.id;
    });
  } catch (e) {
    return { message: errKey(e) };
  }
  redirect(`/live/teacher/homework/${id}`);
}

export async function createTest(_prev: ActionState, form: FormData): Promise<ActionState> {
  const base = NewWork.safeParse(Object.fromEntries(["pair", "title", "date"].map((k) => [k, form.get(k) ?? undefined])));
  const key = readKey(form, true);
  if (!base.success) return { message: "fillAll" };
  if (!key.success) return { message: "keyInvalid" };
  const [groupId, subjectId] = base.data.pair.split(":");
  let id: string;
  try {
    id = await inArea("teacher", async (tx, ctx) => {
      const [row] = await tx.query<{ id: string }>(
        `insert into public.tests (org_id, group_id, subject_id, title, held_on, answer_key, created_by)
         values ($1, $2, $3, $4, $5::date, $6, auth.uid()) returning id`,
        [ctx.org.org_id, groupId, subjectId, base.data.title, base.data.date, JSON.stringify(key.data)],
      );
      return row.id;
    });
  } catch (e) {
    return { message: errKey(e) };
  }
  redirect(`/live/teacher/tests/${id}`);
}

/** One tap: approve every homework copy the AI was sure about. Returns how many. */
export async function approveReadyHomework(assignmentId: string): Promise<{ ok: boolean; n?: number; message?: string }> {
  if (!Uuid.safeParse(assignmentId).success) return { ok: false, message: "generic" };
  try {
    const n = await inArea("teacher", async (tx) => {
      const ready = await tx.query<{ id: string }>(
        `select distinct on (student_id) id, status, flags from public.homework_submissions
         where assignment_id = $1 order by student_id, attempt_no desc`,
        [assignmentId],
      ).then((rows) => (rows as { id: string; status: string; flags: string[] }[]).filter((r) => r.status === "needs_teacher" && r.flags.length === 1 && r.flags[0] === "auto_off"));
      for (const r of ready) await tx.query("select public.review_homework($1, null, null)", [r.id]);
      return ready.length;
    });
    revalidatePath(`/live/teacher/homework/${assignmentId}`);
    return { ok: true, n };
  } catch (e) {
    return { ok: false, message: errKey(e) };
  }
}

const Marks = z.array(z.object({ no: z.string().min(1).max(8), marks: z.number().min(0).max(100).multipleOf(0.5), max: z.number().positive().max(100) })).min(1).max(40);

/** The teacher's own marks (and feedback) for one homework copy. Audited in the database. */
export async function saveHomeworkMarks(submissionId: string, marks: unknown, feedback: string, path: string): Promise<{ ok: boolean; message?: string }> {
  const m = Marks.safeParse(marks);
  if (!Uuid.safeParse(submissionId).success || !m.success || feedback.length > 1000) return { ok: false, message: "generic" };
  try {
    await inArea("teacher", (tx) => tx.query("select public.review_homework($1, $2, $3)", [submissionId, JSON.stringify(m.data), feedback]));
    revalidatePath(safePath(path));
    return { ok: true };
  } catch (e) {
    return { ok: false, message: errKey(e) };
  }
}

export async function approveConfidentTestCopies(testId: string): Promise<{ ok: boolean; n?: number; message?: string }> {
  if (!Uuid.safeParse(testId).success) return { ok: false, message: "generic" };
  try {
    const n = await inArea("teacher", async (tx) => {
      const ids = (await tx.query<{ id: string }>("select id from public.test_copies where test_id = $1 and status = 'suggested'", [testId])).map((r) => r.id);
      if (!ids.length) return 0;
      const [{ n }] = await tx.query<{ n: number }>("select public.approve_test_copies($1, null, null) as n", [ids]);
      return n;
    });
    revalidatePath(`/live/teacher/tests/${testId}`);
    return { ok: true, n };
  } catch (e) {
    return { ok: false, message: errKey(e) };
  }
}

export async function saveTestMarks(copyId: string, marks: unknown, feedback: string, path: string): Promise<{ ok: boolean; message?: string }> {
  const m = Marks.safeParse(marks);
  if (!Uuid.safeParse(copyId).success || !m.success || feedback.length > 1000) return { ok: false, message: "generic" };
  try {
    await inArea("teacher", (tx) => tx.query("select public.approve_test_copies($1, $2, $3)", [[copyId], JSON.stringify(m.data), feedback]));
    revalidatePath(safePath(path));
    return { ok: true };
  } catch (e) {
    return { ok: false, message: errKey(e) };
  }
}

export async function publishTest(testId: string): Promise<{ ok: boolean; n?: number; message?: string }> {
  if (!Uuid.safeParse(testId).success) return { ok: false, message: "generic" };
  try {
    const n = await inArea("teacher", async (tx) => (await tx.query<{ n: number }>("select public.publish_test($1) as n", [testId]))[0].n);
    revalidatePath(`/live/teacher/tests/${testId}`);
    return { ok: true, n };
  } catch (e) {
    return { ok: false, message: errKey(e) };
  }
}

export async function reopenTestCopy(copyId: string, testId: string): Promise<{ ok: boolean; message?: string }> {
  if (!Uuid.safeParse(copyId).success || !Uuid.safeParse(testId).success) return { ok: false, message: "generic" };
  try {
    await inArea("teacher", (tx) => tx.query("select public.reopen_test_copy($1)", [copyId]));
    revalidatePath(`/live/teacher/tests/${testId}`);
    return { ok: true };
  } catch (e) {
    return { ok: false, message: errKey(e) };
  }
}

export async function excuseHomework(assignmentId: string, studentId: string): Promise<{ ok: boolean; message?: string }> {
  if (!Uuid.safeParse(assignmentId).success || !Uuid.safeParse(studentId).success) return { ok: false, message: "generic" };
  try {
    await inArea("teacher", (tx) => tx.query("select public.excuse_homework($1, $2)", [assignmentId, studentId]));
    revalidatePath(`/live/teacher/homework/${assignmentId}`);
    return { ok: true };
  } catch (e) {
    return { ok: false, message: errKey(e) };
  }
}

/** Only our own pages are refreshed. */
function safePath(p: string) {
  return /^\/live\/(teacher|parent)(\/[a-z]+\/[0-9a-f-]{36})?$/.test(p) ? p : "/live";
}

function errKey(e: unknown): string {
  const msg = (e as Error)?.message ?? "";
  for (const k of ["invalid_answer_key", "invalid_marks", "not_ready", "marks_needed", "not_allowed"]) if (msg.includes(k)) return k;
  // Redirects thrown by next/navigation must pass through.
  if ((e as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw e;
  return dbErrorKey(e).replace(/^errors\./, "");
}
