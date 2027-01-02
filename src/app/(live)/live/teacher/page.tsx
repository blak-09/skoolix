import {AcademicReport} from "@/components/live/academic-report";
import {assessmentReport} from "@/server/data/assessment-report";
import {DeviceCheck} from "@/components/live/device-check";
import {listParentRequests} from "@/server/data/admin";
import {cn} from "@/lib/cn";
import {ArrowRight, CalendarCheck} from "lucide-react";
import type {ReactNode} from "react";
import {myGroups} from "@/server/data/teacher";
import { Refresh } from "@/components/live/refresh";
import { BookOpen, ClipboardCheck, Plus } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDate } from "@/components/live/live-shell";
import { teacherHomework, teacherTests } from "@/server/data/checking";
import { asViewer, liveArea } from "@/server/live";

export async function generateMetadata() {
  return { title: (await getTranslations("live.teacher"))("title"), robots: { index: false } };
}

/** The teacher's one list: what needs a tap today comes first. */
export default async function TeacherLive({ searchParams }: { searchParams: Promise<{ error?: string; view?: string }> }) {
  const area = await liveArea("teacher");
  if (!area) return null; // the layout already says "no access"
  const t = await getTranslations("live.teacher");
  const {view}=await searchParams;
  if(view==="progress"){
    const rows=await asViewer(area.viewer,tx=>assessmentReport(tx,area.org.org_id,"teacher"));
    return <><Link className="font-bold underline" href="/live/teacher">Teacher dashboard</Link><h1 className="mt-4 text-3xl font-bold">Assessment reports</h1><AcademicReport rows={rows}/></>;
  }
  if(view==="requests"){
    const requests=await asViewer(area.viewer,tx=>listParentRequests(tx,area.org.org_id,true));
    return <><h1 className="text-3xl font-bold">Parent requests</h1>
      <p className="my-4">Your school administrator approves requests. Only pending requests for classes you lead appear here.</p>
      {!requests.length && <p>No pending requests.</p>}
      {requests.map(r=><Card key={r.id} className="mb-3 p-4"><strong>{r.student_name}</strong><p>{r.group_name} · {r.relationship} · {formatDate(new Date(r.requested_at).toISOString())}</p></Card>)}</>;
  }
  const [homework, exams, groups, attendance] = await asViewer(area.viewer, (tx) => Promise.all([
    teacherHomework(tx, area.org.org_id), teacherTests(tx, area.org.org_id),
    myGroups(tx,area.viewer.userId,area.org.org_id),
    tx.query<{count:number}>("select count(distinct student_id)::int as count from public.class_records where org_id=$1 and kind='attendance' and day=(now() at time zone 'Asia/Kolkata')::date and group_id in (select public.my_teacher_group_ids())",[area.org.org_id]),
  ]));
  const hw=view==="tests"?[]:view==="review"?homework.filter(h=>h.ready+h.look+h.checking>0):homework;
  const tests=view==="homework"?[]:view==="review"?exams.filter(x=>!x.publishedAt && x.copies>0):exams;
  const title=view==="homework"?t("homework"):view==="tests"?t("tests"):view==="scan"?"Scan copies":view==="review"?"Copy review":t("title");
  const todo = hw.reduce((n, h) => n + h.ready + h.look, 0) + tests.reduce((n, x) => n + x.suggested + x.look, 0);
  const publishing=tests.filter(x=>!x.publishedAt && x.approved>0).length;
  const checking=hw.reduce((sum,h)=>sum+h.checking,0)+tests.reduce((sum,x)=>sum+x.checking,0);
  return (
    <>
      <Refresh />
      <h1 className="font-display text-3xl font-bold text-navy">{title}</h1>
      <Link className="inline-block py-3 font-semibold text-indigo-700 underline" href="/live/teacher?view=progress">View academic progress</Link>
      <p className="mt-1 text-lg text-body">{todo ? t("todo", { n: todo }) : checking?checking+" being checked":publishing?"Approved marks are ready for publication.":t("allClear")}</p>
      {(await searchParams).error && <p role="alert">Request could not be updated. Check the request and provide a reason when declining.</p>}
      {view==="scan" && <p className="mt-4 rounded-xl bg-white p-4">Select a test and student to upload a private photo or PDF. For homework, open an assignment to upload a copy or review family submissions.</p>}
      {view==="review" && <DeviceCheck/>}
      {view==="review" && <p className="mt-4 rounded-xl bg-white p-4">Open a submission to review available suggestions or grade it manually. Only a teacher can release marks.</p>}
      {!view && <>
      <dl className="my-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Object.entries({"Assigned classes":groups.length,"Class enrollments":groups.reduce((n,g)=>n+g.students,0),"Attendance recorded today":attendance[0].count,"Awaiting review":todo}).map(([k,v])=>
          <div key={k} className="rounded-xl bg-white p-3"><dt className="text-sm text-muted">{k}</dt><dd className="text-xl font-bold text-navy">{v}</dd></div>)}
      </dl>
      <details className="rounded-xl bg-white p-4"><summary>My classes and subjects</summary>
        {groups.length?groups.map(g=><p key={g.group_id}>{g.group_name} · {g.subjects || "Class teacher"} · {g.students} students</p>):<p>Ask your school administrator to assign a class.</p>}
      </details>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <TaskCard icon={<ClipboardCheck/>} tone={todo?"warning":"success"} kicker="Copy checking" title={todo?todo+" awaiting review":"Review queue"} body="Review homework and test copies before sharing marks." href="/live/teacher?view=review" cta="Review copies"/>
        <TaskCard icon={<CalendarCheck/>} tone="default" kicker="Class register" title={attendance[0].count+" recorded today"} body="Take attendance or post an update for a student." href="/live/teacher/records" cta="Open register"/>
      </div></>}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link href="/live/teacher/homework/new" className={buttonVariants({ variant: "cta", size: "lg" })}>
          <Plus aria-hidden /> {t("newHomework")}
        </Link>
        <Link href="/live/teacher/tests/new" className={buttonVariants({ variant: "secondary", size: "lg" })}>
          <Plus aria-hidden /> {t("newTest")}
        </Link>
      </div>

      {view!=="tests" && <>
      <h2 className="mt-8 flex items-center gap-2 font-display text-xl font-bold text-navy">
        <BookOpen className="size-5" aria-hidden /> {t("homework")}
      </h2>
      {hw.length === 0 ? (
        <p className="mt-2 text-base text-muted">{t("noHomework")}</p>
      ) : (
        <ul className="mt-3 grid gap-3">
          {hw.map((h) => (
            <Card as="li" key={h.id} className="p-0">
              <Link href={`/live/teacher/homework/${h.id}`} className="block rounded-[inherit] p-4 hover:bg-navy-50/50">
                <p className="text-lg font-semibold text-navy">{h.title}</p>
                <p className="text-base text-muted">
                  {h.groupName} · {h.subjectName} · {t("due", { date: formatDate(h.dueAt, true) })}
                </p>
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-base">
                  <span>{t("handedIn", { n: h.handedIn, of: h.students })}</span>
                  {h.checked > 0 && <span className="text-success">{t("checkedN", { n: h.checked })}</span>}
                  {h.ready > 0 && <span className="font-semibold text-brand-700">{t("readyN", { n: h.ready })}</span>}
                  {h.look > 0 && <span className="font-semibold text-warning">{t("lookN", { n: h.look })}</span>}
                  {h.checking > 0 && <span className="text-muted">{t("checkingN", { n: h.checking })}</span>}
                </p>
              </Link>
            </Card>
          ))}
        </ul>
      )}

      </>}
      {view!=="homework" && <>
      <h2 className="mt-8 flex items-center gap-2 font-display text-xl font-bold text-navy">
        <ClipboardCheck className="size-5" aria-hidden /> {t("tests")}
      </h2>
      {tests.length === 0 ? (
        <p className="mt-2 text-base text-muted">{t("noTests")}</p>
      ) : (
        <ul className="mt-3 grid gap-3">
          {tests.map((x) => (
            <Card as="li" key={x.id} className="p-0">
              <Link href={`/live/teacher/tests/${x.id}`} className="block rounded-[inherit] p-4 hover:bg-navy-50/50">
                <p className="text-lg font-semibold text-navy">{x.title}</p>
                <p className="text-base text-muted">
                  {x.groupName} · {x.subjectName} · {formatDate(x.heldOn)}
                </p>
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-base">
                  <span>{t("copiesN", { n: x.copies, of: x.students })}</span>
                  {x.suggested > 0 && <span className="font-semibold text-brand-700">{t("readyN", { n: x.suggested })}</span>}
                  {x.look > 0 && <span className="font-semibold text-warning">{t("lookN", { n: x.look })}</span>}
                  {x.checking > 0 && <span className="text-muted">{t("checkingN", { n: x.checking })}</span>}
                  {x.publishedAt ? <span className="text-success">{t("publishedOn", { date: formatDate(x.publishedAt) })}</span> : x.approved > 0 && <span>{t("approvedN", { n: x.approved })}</span>}
                </p>
              </Link>
            </Card>
          ))}
        </ul>
      )}
      </>}
    </>
  );
}

function TaskCard({ tone, icon, kicker, title, body, href, cta, children }: { tone: "warning" | "success" | "default"; icon: ReactNode; kicker: string; title: string; body: string; href: string; cta: string; children?: ReactNode }) {
  return (
    <Card className={cn("flex flex-col p-5", tone === "warning" && "border-l-4 border-l-orange-400", tone === "success" && "border-l-4 border-l-success")}>
      <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted">
        <span className={cn("grid size-8 place-items-center rounded-full [&>svg]:size-4", tone === "warning" ? "bg-warning-bg text-warning" : tone === "success" ? "bg-success-bg text-success" : "bg-brand-50 text-brand-700")}>{icon}</span>
        {kicker}
      </div>
      <h2 className="mt-3 font-display text-lg font-bold text-navy">{title}</h2>
      <p className="mt-1 text-body">{body}</p>
      {children}
      <div className="mt-auto pt-4">
        <Link href={href} className={buttonVariants({ variant: tone === "warning" ? "primary" : "secondary", size: "compact" })}>
          {cta} <ArrowRight aria-hidden />
        </Link>
      </div>
    </Card>
  );
}
