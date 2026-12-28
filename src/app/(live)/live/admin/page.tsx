import { Refresh } from "@/components/live/refresh";
import { getLocale, getTranslations } from "next-intl/server";
import { Office } from "@/components/live/office";
import { Records } from "@/components/live/records";
import { LiveShell, NoAccess } from "@/components/live/live-shell";
import { dashboardCounts } from "@/server/data/admin";
import { asViewer, liveArea } from "@/server/live";
import { websiteAiConfig } from "@/lib/ai/config";

export default async function AdminDashboard({searchParams}:{searchParams:Promise<{error?:string; saved?:string}>}) {
  const area = await liveArea("admin");
  if (!area) return <NoAccess />;
  const t = await getTranslations("live.admin");
  const counts = await asViewer(area.viewer, (tx) => dashboardCounts(tx, area.org.org_id));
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
      </dl>
      {(await searchParams).error && <p role="alert">{(await getTranslations("live.family"))("failed")}</p>}
      {Number.isSafeInteger(saved) && saved>0 && <p role="status">{(await getTranslations("live.setup"))("saved",{n:saved})}</p>}
      <Office area={area} />
      <Records area={area} />
    </LiveShell>
  );
}
