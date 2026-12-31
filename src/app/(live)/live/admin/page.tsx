import { Users, GraduationCap, School, Contact, Inbox, CalendarCheck, BookOpen, ClipboardList, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import {SetupGuide} from "@/components/live/setup-guide";
import { Refresh } from "@/components/live/refresh";
import { getLocale, getTranslations } from "next-intl/server";
import { Office } from "@/components/live/office";
import { Records } from "@/components/live/records";
import { LiveShell, NoAccess } from "@/components/live/live-shell";
import { dashboardCounts } from "@/server/data/admin";
import { asViewer, liveArea } from "@/server/live";
import { websiteAiConfig } from "@/lib/ai/config";

export default async function AdminDashboard({searchParams}:{searchParams:Promise<{error?:string; setup?:string; saved?:string}>}) {
  const area = await liveArea("admin");
  if (!area) return <NoAccess />;
  const t = await getTranslations("live.admin");
  const [counts,[academic]]=await asViewer(area.viewer,tx=>Promise.all([
    dashboardCounts(tx,area.org.org_id),
    tx.query<{today:number;expected:number;completed:number;pending:number}>(`
    with homework as (
      select latest.status from public.homework_assignments h join public.enrollments e on e.group_id=h.group_id
      join public.students s on s.id=e.student_id and s.status='active'
      left join lateral (select status from public.homework_submissions c where c.assignment_id=h.id
        and c.student_id=e.student_id order by attempt_no desc limit 1) latest on true
      where h.org_id=$1 and latest.status is distinct from 'excused')
    select (select count(distinct student_id)::int from public.class_records where org_id=$1 and day=(now() at time zone 'Asia/Kolkata')::date and kind='attendance') today,
      count(*)::int expected, (count(*) filter(where status='checked'))::int completed,
      (count(*) filter(where status='needs_teacher')+(select count(*) from public.test_copies where org_id=$1 and status in ('needs_teacher','suggested')))::int pending
    from homework`,[area.org.org_id]),
  ]));
  const saved = Number((await searchParams).saved);
  const cost = new Intl.NumberFormat(await getLocale(), { style: "currency", currency: "INR" });

  const metrics = [
    [t("students"), counts.students, GraduationCap],
    [t("teachers"), counts.teachers, Users],
    [t("groups"), counts.groups, School],
    [t("approved_parents"), counts.approved_parents, Contact],
  ] as const;
  const actions = [
    ["Classes & students", "/live/directory", Contact],
    ["Access requests", "#school-tools", Inbox],
    ["Subjects & staff", "#subjects", BookOpen],
    ["Attendance", "#attendance", CalendarCheck],
  ] as const;
  return (
    <LiveShell role={area.org.role} orgName={area.org.org_name} links={[{href:"/live/directory",label:"Directory"}]}>
      <Refresh />
      <h1 className="font-display text-3xl font-bold text-navy">{t("title")}</h1>
      <p className="mt-2 text-body">{t(websiteAiConfig() ? "configured" : "manual")}</p>

      <SetupGuide notice={(await searchParams).setup}>
        <nav aria-label="School shortcuts" className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {actions.map(([label,href,Icon])=>{
            const content=<><Icon aria-hidden className="size-5 shrink-0 text-teal-800"/>{label}<ArrowUpRight aria-hidden className="ml-auto hidden size-4 sm:block"/></>;
            const style="flex min-h-14 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm font-semibold text-navy hover:border-teal hover:bg-teal-50";
            return href.startsWith("#") ? <a key={href} className={style} href={href}>{content}</a> :
              <Link key={href} className={style} href={href}>{content}</Link>;
          })}
        </nav>
        <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {metrics.map(([label,value,Icon])=>
            <div key={label} className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
              <dt className="flex items-center justify-between gap-1 text-sm font-medium text-muted">{label}<Icon aria-hidden className="size-5 shrink-0 text-teal-800"/></dt>
              <dd className="mt-2 font-display text-3xl font-bold tabular-nums text-navy">{value}</dd>
            </div>)}
        </dl>
        <section className="mt-4 rounded-2xl border border-line bg-white p-5">
          <h2 className="flex items-center gap-2 font-bold text-navy"><ClipboardList aria-hidden className="size-5 text-teal-800"/>Academic activity</h2>
          <dl className="mt-3 grid gap-3 sm:grid-cols-3">
            {Object.entries({"Attendance recorded today":academic.today,"Homework reviewed":academic.expected?Math.round(100*academic.completed/academic.expected)+"%":"No assignments","Pending evaluations":academic.pending}).map(([k,v])=>
              <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="text-xl font-semibold text-navy">{v}</dd></div>)}
          </dl>
          <details className="mt-3 border-t border-line pt-2">
            <summary className="cursor-pointer py-2 text-sm font-semibold text-teal-800">Requests, invitations and AI usage</summary>
            <dl className="grid gap-3 sm:grid-cols-2">
              {(["pending_links","pending_invites","checks_this_month","cost_paise"] as const).map(key=>
                <div key={key}><dt className="text-sm text-muted">{t(key)}</dt><dd className="font-bold">{key==="cost_paise"?cost.format(Number(counts[key])/100):counts[key]}</dd></div>)}
            </dl>
          </details>
        </section>
      </SetupGuide>
      {(await searchParams).error && <p role="alert">{(await getTranslations("live.family"))("failed")}</p>}
      {Number.isSafeInteger(saved) && saved>0 && <p role="status">{(await getTranslations("live.setup"))("saved",{n:saved})}</p>}
      <div id="school-tools" className="scroll-mt-44"><Suspense fallback={<p role="status">Loading classes and requests...</p>}><Office area={area} /></Suspense></div>
      <div id="attendance" className="scroll-mt-44"><Suspense fallback={<p role="status">Loading attendance...</p>}><Records area={area} /></Suspense></div>
    </LiveShell>
  );
}
