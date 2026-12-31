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
  return (
    <LiveShell role={area.org.role} orgName={area.org.org_name} links={[{href:"/live/directory",label:"Directory"}]}>
      <Refresh />
      <h1 className="font-display text-3xl font-bold text-navy">{t("title")}</h1>
      <p className="mt-2 text-body">{t(websiteAiConfig() ? "configured" : "manual")}</p>
      <dl className="mt-6 grid grid-cols-2 gap-4">
        {Object.entries(counts).map(([key, value]) => (
          <div key={key} className="rounded-xl border border-line bg-surface p-4">
            <dt className="text-muted">{t(key as keyof typeof counts)}</dt>
            <dd className="mt-1 text-2xl font-semibold text-navy">
              {key === "cost_paise" ? cost.format(Number(value) / 100) : value}
            </dd>
          </div>
        ))}
        {Object.entries({"Attendance recorded today":academic.today,"Homework reviewed":academic.expected?Math.round(100*academic.completed/academic.expected)+"%":"No assignments","Pending evaluations":academic.pending}).map(([k,v])=>
          <div key={k} className="rounded-xl border border-line bg-surface p-4"><dt className="text-muted">{k}</dt><dd className="text-xl font-semibold text-navy">{v}</dd></div>)}
      </dl>
      {(await searchParams).error && <p role="alert">{(await getTranslations("live.family"))("failed")}</p>}
      {Number.isSafeInteger(saved) && saved>0 && <p role="status">{(await getTranslations("live.setup"))("saved",{n:saved})}</p>}
      <SetupGuide notice={(await searchParams).setup}/>
      <div id="school-tools"><Suspense fallback={<p role="status">Loading classes and requests...</p>}><Office area={area} /></Suspense></div>
      <Suspense fallback={<p role="status">Loading attendance...</p>}><Records area={area} /></Suspense>
    </LiveShell>
  );
}
