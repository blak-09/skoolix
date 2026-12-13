import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { inArea, requireArea } from "@/lib/area";
import { dashboardCounts, setupStatus } from "@/lib/data/admin";
import { formatNumber } from "@/lib/format";
import { Card, Notice, PageHeader, StatTile } from "@/components/ui/basics";
import { Icon } from "@/components/icons";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("dashboard") };
}

export default async function AdminDashboard() {
  if (!(await requireArea("admin"))) return null;
  const t = await getTranslations("admin");
  const { counts, setup, joinCode, org } = await inArea("admin", async (tx, { org }) => {
    const [{ join_code }] = await tx.query<{ join_code: string }>("select join_code from public.organizations where id = $1", [org.org_id]);
    return { counts: await dashboardCounts(tx, org.org_id), setup: await setupStatus(tx, org.org_id), joinCode: join_code, org };
  });

  const steps = [
    { done: setup.profile && setup.branding, label: t("check.branding"), href: "/admin/setup?step=2" },
    { done: setup.year, label: t("check.year"), href: "/admin/setup?step=3" },
    { done: setup.groups, label: org.org_type === "school" ? t("check.classes") : t("check.batches"), href: "/admin/setup?step=4" },
    { done: setup.subjects, label: t("check.subjects"), href: "/admin/setup?step=5" },
    { done: setup.teachers, label: t("check.teachers"), href: "/admin/teachers" },
    { done: setup.students, label: t("check.students"), href: "/admin/students/import" },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <>
      <PageHeader title={t("dashboardTitle")} intro={t("dashboardIntro")} />

      {doneCount < steps.length && (
        <Card title={t("checklistTitle")} className="mb-6">
          <p className="mb-3 text-base text-muted">{t("checklistProgress", { done: doneCount, total: steps.length })}</p>
          <ol className="space-y-2">
            {steps.map((s) => (
              <li key={s.href}>
                <Link href={s.href} className="flex min-h-11 items-center gap-3 rounded-lg px-2 hover:bg-cream">
                  <span
                    aria-hidden="true"
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
                      s.done ? "border-success bg-success text-white" : "border-line text-transparent"
                    }`}
                  >
                    <Icon name="check" className="h-4 w-4" />
                  </span>
                  <span className={s.done ? "text-muted line-through" : "font-medium text-ink"}>{s.label}</span>
                  <span className="sr-only">{s.done ? t("check.done") : t("check.todo")}</span>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={t("stats.students")} value={formatNumber(counts.students)} href="/admin/students" />
        <StatTile
          label={org.org_type === "school" ? t("stats.sections") : t("stats.batches")}
          value={formatNumber(counts.groups)}
          href="/admin/groups"
        />
        <StatTile label={t("stats.teachers")} value={formatNumber(counts.teachers)} href="/admin/teachers" />
        <StatTile label={t("stats.pendingParents")} value={formatNumber(counts.pending_links)} href="/admin/parent-requests" />
      </div>

      <Card title={t("joinCodeTitle")} className="mt-6">
        <p className="text-base text-muted">{t("joinCodeIntro")}</p>
        <p className="mt-3 font-mono text-3xl font-bold tracking-[0.3em] text-navy" aria-label={joinCode.split("").join(" ")}>
          {joinCode}
        </p>
        <div className="mt-3">
          <Notice>{t("joinCodeHow")}</Notice>
        </div>
      </Card>
    </>
  );
}
