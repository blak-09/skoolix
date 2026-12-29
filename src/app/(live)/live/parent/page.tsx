import { Refresh } from "@/components/live/refresh";
import { RefreshChecks } from "@/components/live/refresh-checks";
import { Records } from "@/components/live/records";
import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/card";
import { CopyUpload } from "@/components/live/copy-upload";
import { formatDate } from "@/components/live/live-shell";
import { parentChildren } from "@/server/data/checking";
import { asViewer, liveArea } from "@/server/live";
import { familySummary } from "@/server/data/family-summary";
import type { ChildView } from "@/server/data/checking";

export async function generateMetadata() {
  return { title: (await getTranslations("live.parent"))("title"), robots: { index: false } };
}

/**
 * The parent's real screen. RLS returns only their approved children, only checked homework
 * and only published tests. Unapproved test marks and AI suggestions never reach this page.
 */
export default async function ParentLive() {
  const area = await liveArea("parent");
  if (!area) return null; // the layout already says "no access"
  const t = await getTranslations("live.parent");
  const kids = await asViewer(area.viewer, (tx) => parentChildren(tx, area.org.org_id));
  if (kids.length === 0) {
    const pending=await asViewer(area.viewer,async tx=>(await tx.query("select id from public.parent_links where org_id=$1 and parent_id=auth.uid() and status='pending' limit 1",[area.org.org_id])).length>0);
    return (
      <>
        <Refresh />
        {pending && <p role="status">Your request is pending school approval. You will be able to access your child&apos;s academic information once your school approves your account.</p>}
      <h1 className="font-display text-3xl font-bold text-navy">{t("title")}</h1>
        <p className="mt-2 text-lg text-body">{t("noChild")}</p>
      </>
    );
  }
  return (
    <>
      <h1 className="font-display text-3xl font-bold text-navy">{t("title")}</h1>
      {kids.some(k=>k.homework.some(h=>h.status==="checking")) && <RefreshChecks />}
      {kids.map((k) => (
        <section key={k.studentId} className="mt-6" aria-labelledby={`kid-${k.studentId}`}>
          <h2 id={`kid-${k.studentId}`} className="font-display text-2xl font-bold text-navy">
            {k.name} <span className="text-lg font-normal text-muted">· {k.groupName}</span>
          </h2>

          <FamilySummary child={k} />
          <h3 id={"due-" + k.studentId} className="mt-4 text-xl font-semibold text-navy">{t("toDo")}</h3>
          {k.toDo.length === 0 ? (
            <p className="text-base text-muted">{t("nothingDue")}</p>
          ) : (
            <ul className="mt-2 grid gap-3">
              {k.toDo.map((h) => (
                <Card as="li" key={h.id} className="grid gap-2 p-4">
                  <p className="text-lg font-semibold text-navy">{h.title}</p>
                  <p className="text-base text-muted">
                    {h.subjectName} · {new Date(h.dueAt) < new Date() ? t("wasDue", { date: formatDate(h.dueAt, true) }) : t("due", { date: formatDate(h.dueAt, true) })}
                  </p>
                  <CopyUpload preview kind="homework" workId={h.id} studentId={k.studentId} label={t("upload")} />
                  <p className="text-base text-muted">{t("uploadHint")}</p>
                </Card>
              ))}
            </ul>
          )}

          <h3 className="mt-6 text-xl font-semibold text-navy">{t("homework")}</h3>
          {k.homework.length === 0 ? (
            <p className="text-base text-muted">{t("noHomework")}</p>
          ) : (
            <ul className="mt-2 grid gap-3">
              {k.homework.map((h) => (
                <Card as="li" key={h.id} className="grid gap-1 p-4">
                  <p className="text-lg font-semibold text-navy">{h.title}</p>
                  <p className="text-base text-muted">{h.subjectName}</p>
                  {h.status === "checked" ? (
                    <>
                      <p className="text-lg font-semibold text-success">{t("score", { n: h.total ?? 0, of: h.max })}</p>
                      <p>{t("teacherChecked")}</p>
                      {h.marks?.map(m => <p key={m.no}>Q{m.no} · {m.marks} / {m.max}</p>)}
                      {h.feedback && <p className="rounded-[var(--radius-md)] bg-paper p-2 text-base text-ink">{h.feedback}</p>}
                    </>
                  ) : (
                    <p className="text-base text-body">{t("withTeacher")}</p>
                  )}
                  <PageLinks files={h.files} label={t("page")} />
                </Card>
              ))}
            </ul>
          )}

          <h3 className="mt-6 text-xl font-semibold text-navy">{t("tests")}</h3>
          {k.tests.length === 0 ? (
            <p className="text-base text-muted">{t("noTests")}</p>
          ) : (
            <ul className="mt-2 grid gap-3">
              {k.tests.map((x) => (
                <Card as="li" key={x.id} className="grid gap-1 p-4">
                  <p className="text-lg font-semibold text-navy">{x.title}</p>
                  <p className="text-base text-muted">
                    {x.subjectName} · {formatDate(x.heldOn)}
                  </p>
                  <p className="text-lg font-semibold text-navy">{t("score", { n: x.total, of: x.max })}</p>
                  <p className="text-base text-body">{t("teacherChecked")}</p>
                  {x.marks.map(m => <p key={m.no}>Q{m.no} · {m.marks} / {m.max}</p>)}
                  {x.feedback && <p className="rounded-[var(--radius-md)] bg-paper p-2 text-base text-ink">{x.feedback}</p>}
                  <PageLinks files={x.files} label={t("page")} />
                </Card>
              ))}
            </ul>
          )}
          <Records area={area} student={k.studentId} />
        </section>
      ))}
    </>
  );
}

function FamilySummary({ child }: { child: ChildView }) {
  const { overdue, upcoming, waiting, rows } = familySummary(child, new Date());
  return <Card className="mt-4 grid gap-2 p-4">
    <h3 className="text-lg font-semibold">Homework reminders</h3>
    <p>{overdue} overdue · {upcoming} upcoming · {waiting} awaiting review</p>
    {!!(overdue + upcoming) && <a className="underline" href={"#due-" + child.studentId}>View assignments</a>}
    {!!rows.length && <details>
      <summary className="cursor-pointer font-semibold">Subject totals</summary>
      <p>Based on released results shown below. These are not final grades.</p>
      {rows.map(row => <p key={row.name}>{row.name} · {row.count} results · {row.earned} / {row.possible}</p>)}
    </details>}
  </Card>;
}

function PageLinks({ files, label }: { files: string[]; label: string }) {
  if (files.length === 0) return null;
  return (
    <p className="flex flex-wrap gap-2">
      {files.map((f, i) => (
        <a key={f} href={`/api/copies/file/${f}`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center font-semibold text-brand-700 underline underline-offset-4">
          {label} {i + 1}
        </a>
      ))}
    </p>
  );
}
