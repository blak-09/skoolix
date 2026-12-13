import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AccessDenied, AppShell } from "@/components/app-shell";
import { ActionForm, Field, SelectField, SubmitButton } from "@/components/ui/form";
import { Badge, Card, PageHeader } from "@/components/ui/basics";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { getViewer } from "@/lib/viewer";
import { createOrganization } from "./actions";

export async function generateMetadata() {
  return { title: (await getTranslations("platform"))("title") };
}

/**
 * Platform admin (Skoolix team): create organisations and invite their first
 * admin. Sees organisation names and counts only, never student work.
 */
export default async function PlatformPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (!viewer.isPlatformAdmin) return <AccessDenied />;
  const t = await getTranslations("platform");
  const db = await getDb();
  const orgs = await db.asUser({ userId: viewer.userId, ip: viewer.ip }, (tx) =>
    tx.query<{ id: string; name: string; type: string; join_code: string; created_at: Date; setup: boolean }>(
      `select id, name, type, join_code, created_at, setup_completed_at is not null as setup
       from public.organizations order by created_at desc`,
    ),
  );
  return (
    <AppShell viewer={viewer} org={null} nav={[{ href: "/platform", label: t("title"), icon: "building" }]}>
      <PageHeader title={t("title")} intro={t("intro")} />
      <div className="space-y-6">
        <Card title={t("createTitle")}>
          <ActionForm action={createOrganization} className="grid gap-4 sm:grid-cols-2">
            <Field name="name" label={t("name")} maxLength={120} required />
            <SelectField
              name="type"
              label={t("type")}
              options={[
                { value: "school", label: t("school") },
                { value: "coaching", label: t("coaching") },
              ]}
            />
            <Field name="adminEmail" type="email" label={t("adminEmail")} hint={t("adminEmailHint")} maxLength={200} required />
            <div className="sm:col-span-2">
              <SubmitButton>{t("create")}</SubmitButton>
            </div>
          </ActionForm>
        </Card>
        <Card title={t("listTitle")}>
          <ul className="divide-y divide-line">
            {orgs.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-48 flex-1">
                  <p className="font-semibold">{o.name}</p>
                  <p className="text-sm text-muted">
                    {t(o.type as "school" | "coaching")} · {formatDate(o.created_at)}
                  </p>
                </div>
                <span className="font-mono text-base tracking-widest">{o.join_code}</span>
                {o.setup ? <Badge tone="success">{t("setupDone")}</Badge> : <Badge tone="warning">{t("setupPending")}</Badge>}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </AppShell>
  );
}
