import {Meetings} from "@/components/live/meetings";
import Link from "next/link";
import {CalendarCheck,GraduationCap,MessageSquareHeart,NotebookPen} from "lucide-react";
import {StatTile} from "@/components/ui/stat-tile";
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
export default async function ParentLive({searchParams}:{searchParams:Promise<{view?:string;failed?:string}>}) {
  const area = await liveArea("parent");
  if (!area) return null; // the layout already says "no access"
  const t = await getTranslations("live.parent");
  const {view,failed}=await searchParams;
  const record=["remark","sports","meeting","attendance"].find(k=>k===view) as "remark"|"sports"|"meeting"|"attendance"|undefined;
  const titles=new Map(Object.entries({homework:"Homework",marks:"Marks",alerts:"Alerts",remark:"Remarks",sports:"Sports",meeting:"Meetings",attendance:"Attendance"}));
  const [kids,stats] = await asViewer(area.viewer, async tx=>{
    const children=await parentChildren(tx, area.org.org_id);
    const stats=!view && children.length?await tx.query<{student_id:string;present:number;days:number;remarks:number}>(
      `select student_id, count(*) filter(where kind='attendance' and status in ('present','late'))::int as present,
       count(*) filter(where kind='attendance' and status<>'leave')::int as days,
       count(*) filter(where kind='remark')::int as remarks
       from public.class_records where org_id=$1 and student_id=any($2::uuid[])
         and (kind='remark' or (kind='attendance' and day between date_trunc('month',now() at time zone 'Asia/Kolkata')::date
           and (now() at time zone 'Asia/Kolkata')::date))
       group by student_id`,
       [area.org.org_id,children.map(c=>c.studentId)]):[];
    return [children,stats] as const;
  });
  if (kids.length === 0) {
    const pending=await asViewer(area.viewer,async tx=>(await tx.query("select id from public.parent_links where org_id=$1 and parent_id=auth.uid() and status='pending' limit 1",[area.org.org_id])).length>0);
    return (
      <>
        <Refresh />
        {pending && <p role="status">Your request is pending school approval. You will be able to access your child&apos;s academic information once your school approves your account.</p>}
      <h1 className="font-display text-3xl font-bold text-navy">{titles.get(view||"")||t("title")}</h1>
        <p className="mt-2 text-lg text-body">{t("noChild")}</p>
      </>
    );
  }
  return (
    <>
      <h1 className="font-display text-3xl font-bold text-navy">{titles.get(view||"")||t("title")}</h1>
      <Refresh/>
      {kids.length>1 && <nav aria-label="Jump to child" className="my-3 flex flex-wrap gap-2">{kids.map(k=><a className="rounded-xl border border-line bg-white px-4 py-3 font-semibold text-teal-800" key={k.studentId} href={"#kid-"+k.studentId}>{k.name}</a>)}</nav>}
      {kids.some(k=>k.homework.some(h=>h.status==="checking")) && <RefreshChecks />}
      {failed && <p role="alert">Could not submit the meeting request. Check the date and class teacher assignment.</p>}
      {view==="alerts" && <Link href="/live/account" className="inline-block py-3 font-semibold underline">Manage result emails</Link>}
      {kids.map((k) => {
        const statsForChild=stats.find(row=>row.student_id===k.studentId);
        const latest=k.tests[0];
        const homework=k.homework.filter(h=>view!=="marks"||(h.status==="checked" && h.checkedByKind==="teacher" && h.total!==null));
        const practice=[...homework.filter(h=>h.status==="checked" && h.checkedByKind==="teacher" && h.total!==null),...k.tests]
          .flatMap(item=>(item.marks??[]).filter(q=>q.marks<q.max).map(q=>({title:item.title,subject:item.subjectName,...q})));
        return (
        <section key={k.studentId} className="mt-6" aria-labelledby={`kid-${k.studentId}`}>
          <h2 id={`kid-${k.studentId}`} className="font-display text-2xl font-bold text-navy">
            {k.name} <span className="text-lg font-normal text-muted">· {k.groupName}</span>
          </h2>

          {!view && <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Link href={"/live/parent?view=attendance#kid-"+k.studentId}><StatTile className="h-full" label="Attendance" icon={<CalendarCheck/>} value={statsForChild?.days?Math.round(100*statsForChild.present/statsForChild.days):0} format={n=>statsForChild?.days?n+"%":"No records"} hint="This month · present or late, excluding leave"/></Link>
            <Link href={"/live/parent?view=homework#kid-"+k.studentId}><StatTile className="h-full" label="Homework due" value={k.toDo.length} icon={<NotebookPen/>} tone={k.toDo.length?"warning":"success"}/></Link>
            <Link href={"/live/parent?view=marks#kid-"+k.studentId}><StatTile className="h-full" label="Latest test" value={latest?.total??0} format={n=>latest?n+" / "+latest.max:"No marks"} icon={<GraduationCap/>} hint={latest?.title}/></Link>
            <Link href={"/live/parent?view=remark#kid-"+k.studentId}><StatTile className="h-full" label="Teacher remarks" value={statsForChild?.remarks??0} icon={<MessageSquareHeart/>}/></Link>
          </div>}
          {view==="alerts" && <Card className="mt-4 grid gap-2 p-4">
            <h3 className="text-lg font-semibold">Released results</h3>
            {latest && <p>Latest test · {latest.title} · {latest.total} / {latest.max}</p>}
            {homework.filter(h=>h.status==="checked" && h.checkedByKind==="teacher" && h.total!==null).slice(0,3).map(h=>
              <p key={h.id}>{h.title} · {h.total} / {h.max}</p>)}
            {!latest && !homework.some(h=>h.status==="checked" && h.checkedByKind==="teacher" && h.total!==null) && <p>No results released yet.</p>}
            <Link className="py-2 font-semibold text-teal-800 underline" href={"/live/parent?view=marks#kid-"+k.studentId}>View results and feedback</Link>
          </Card>}
          {(!view||view==="alerts"||view==="homework") && <FamilySummary child={k} />}
          {(!view||view==="homework"||view==="alerts") && <>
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
                  {h.instructions && <p className="whitespace-pre-wrap break-words rounded-lg bg-paper p-3">{h.instructions}</p>}
                  <CopyUpload kind="homework" workId={h.id} studentId={k.studentId} label={t("upload")} />
                  <p className="text-base text-muted">{t("uploadHint")}</p>
                </Card>
              ))}
            </ul>
          )}

          </>}
          {(!view||view==="homework"||view==="marks") && <>
          <h3 className="mt-6 text-xl font-semibold text-navy">{t("homework")}</h3>
          {homework.length === 0 ? (
            <p className="text-base text-muted">{t("noHomework")}</p>
          ) : (
            <ul className="mt-2 grid gap-3">
              {homework.map((h) => (
                <Card as="li" key={h.id} className="grid gap-1 p-4">
                  <p className="text-lg font-semibold text-navy">{h.title}</p>
                  <p className="text-base text-muted">{h.subjectName}</p>
                  {h.status === "checked" && h.checkedByKind==="teacher" && h.total!==null ? (
                    <>
                      <p className="text-lg font-semibold text-success">{t("score", { n: h.total, of: h.max })}</p>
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

          </>}
          {(!view||view==="marks") && <>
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
          </>}
          {view==="marks" && <section className="my-5 rounded-2xl border border-line bg-white p-5">
            <h3 className="text-lg font-bold">Student practice</h3>
            {practice.length ? <><p>Use your checked notebook to redo these questions. Compare your new steps with your teacher’s feedback.</p>
              {practice.map((item,i)=><div key={i} className="mt-2 border-t border-line py-2">{item.subject} · {item.title} · Question {item.no} · {item.marks} of {item.max} marks</div>)}</>:<p>No questions to revisit in your released results.</p>}
          </section>}
          {view==="meeting" && <Meetings student={k.studentId}/>}
          {(!view||record||view==="alerts") && <Records area={area} student={k.studentId} kind={record}/> }
        </section>
      );})}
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
      <p>Based on recent released results. These are not final grades.</p>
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
