import {BatchCopies} from "./batch-copies";
import { WorkReport } from "./work-report";
import { RefreshChecks } from "./refresh-checks";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { WorkDetail } from "@/server/data/checking";
import { ApproveAll, PublishTest } from "./bulk-actions";
import { CopyCard } from "./copy-review";
import { formatDate } from "./live-shell";

/**
 * One homework or test for the teacher, sorted by what needs them: "please look" first,
 * then the one-tap "ready" group, then the rest. Nothing here needs more than a tap or two.
 */
export async function WorkPage({ kind, work }: { kind: "homework" | "test"; work: WorkDetail }) {
  const t = await getTranslations("live.work");
  const path = `/live/teacher/${kind === "homework" ? "homework" : "tests"}/${work.id}`;
  const c = work.copies;
  const isReady = (x: (typeof c)[number]) => (kind === "homework" ? x.status === "needs_teacher" && x.flags.length === 1 && x.flags[0] === "auto_off" : x.status === "suggested");
  const look = c.filter((x) => x.status === "needs_teacher" && !isReady(x));
  const ready = c.filter(isReady);
  const checking = c.filter((x) => ["submitted", "checking", "uploaded"].includes(x.status));
  const done = c.filter((x) => ["checked", "approved", "published", "excused"].includes(x.status));
  const missing = c.filter((x) => x.status === "not_submitted" || x.status === "late");
  const approved = c.filter((x) => x.status === "approved").length;

  const sequence=[...look,...ready,...checking,...missing,...done];
  const positions=new Map(sequence.map((row,i)=>[row.studentId,i]));
  const section = (title: string, list: typeof c, hint?: string, open = false) =>
    list.length > 0 && (
      <section className="mt-6">
        <h2 className="font-display text-xl font-bold text-navy">
          {title} <span className="text-muted">({list.length})</span>
        </h2>
        {hint && <p className="text-base text-muted">{hint}</p>}
        <ul className="mt-3 grid gap-2">
          {list.map((x) => (
            <CopyCard previous={sequence[positions.get(x.studentId)!-1]?.studentId} next={sequence[positions.get(x.studentId)!+1]?.studentId} key={x.studentId + x.status + x.id} kind={kind} workId={work.id} copy={x} keyLines={work.key} path={path} open={open && list.length <= 3} allowDevice={kind === "test" || work.checkMode === "ai_auto"} />
          ))}
        </ul>
      </section>
    );

  return (
    <>
      {checking.length > 0 && <RefreshChecks />}
      <Link href="/live/teacher" className="inline-flex min-h-11 items-center font-semibold text-brand-700">← {t("back")}</Link>
      <h1 className="font-display text-3xl font-bold text-navy">{work.title}</h1>
      <WorkReport work={work}/>
      {!work.publishedAt && <BatchCopies kind={kind} id={work.id} students={missing.map(c=>({id:c.studentId,name:c.studentName,roll:c.rollNo}))}/>}
      {!!work.matches.length && <details className="my-4 rounded-xl border border-line bg-warning-bg p-4">
        <summary className="cursor-pointer font-semibold">Review identical uploads ({work.matches.length})</summary>
        <p>These files match exactly. Check for shared worksheets or upload mistakes. Marks are unchanged.</p>
        {work.matches.map(group => <div key={group[0].file} className="mt-3 flex gap-4 overflow-x-auto">
          {group.map(({file,student,page}) => <a key={file} className="shrink-0 underline" target="_blank" rel="noopener" href={"/api/copies/file/" + file}>
            {student} · Page {page}
            {/* eslint-disable-next-line @next/next/no-img-element -- authenticated private file */}
            <img alt="" loading="lazy" className="h-48 w-auto" src={"/api/copies/file/" + file} />
          </a>)}
        </div>)}
      </details>}
      <p className="text-lg text-body">
        {work.groupName} · {work.subjectName} · {kind === "homework" ? t("due", { date: formatDate(work.when, true) }) : formatDate(work.when)} · {t("maxMarks", { n: work.maxMarks })}
      </p>
      {kind === "homework" && work.checkMode === "teacher_only" && <p className="mt-2 rounded-[var(--radius-md)] bg-info-bg p-3 text-base text-ink">{t("teacherOnly")}</p>}
      {kind === "test" && <p className="mt-2 rounded-[var(--radius-md)] bg-info-bg p-3 text-base text-ink">{work.publishedAt ? t("testPublished", { date: formatDate(work.publishedAt) }) : t("testRule")}</p>}

      <details className="mt-3 rounded-[var(--radius-md)] border border-line bg-surface p-3">
        <summary className="min-h-11 cursor-pointer content-center font-semibold text-navy">{t("keyTitle", { n: work.key.length })}</summary>
        <ol className="mt-2 grid gap-1 text-base">
          {work.key.map((k) => (
            <li key={k.no}>
              <strong>{t("q", { no: k.no })}</strong> {k.question && <span>{k.question} · </span>}{k.answer} <span className="text-muted">({t("marks", { n: k.marks })})</span>
              {k.rubric && <p>Marking criteria · {k.rubric}</p>}
            </li>
          ))}
        </ol>
      </details>

      {ready.length > 0 && (
        <div className="mt-5 grid gap-2 rounded-[var(--radius-lg)] border border-brand-200 bg-brand-50 p-4">
          <p className="text-lg text-navy">{kind === "homework" ? t("readyHw", { n: ready.length }) : t("readyTest", { n: ready.length })}</p>
          <ApproveAll kind={kind} workId={work.id} n={ready.length} />
        </div>
      )}
      {kind === "test" && approved > 0 && (
        <div className="mt-4 grid gap-2 rounded-[var(--radius-lg)] border border-line bg-surface p-4">
          <p className="text-lg text-navy">{t("publishHint", { n: approved })}</p>
          <PublishTest testId={work.id} n={approved} />
        </div>
      )}

      {section(t("look"), look, t("lookHint"), true)}
      {section(t("ready"), ready, t("readyHint"))}
      {section(t("checking"), checking, t("checkingHint"))}
      {section(kind === "homework" ? t("missingHw") : t("missingTest"), missing, kind === "homework" ? t("missingHwHint") : t("missingTestHint"))}
      {section(t("done"), done)}
    </>
  );
}
