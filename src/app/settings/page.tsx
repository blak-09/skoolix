import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AppShell } from "@/components/app-shell";
import { LanguageSwitch } from "@/components/language-switch";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { Card, PageHeader } from "@/components/ui/basics";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { activeMembership, getViewer, homePathFor, type Role } from "@/lib/viewer";
import { saveMyProfile } from "./actions";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("settings") };
}

/** P11 / A10 (Week 1 part): language, my name and phone, my consent record. */
export default async function SettingsPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const t = await getTranslations("settings");
  const tn = await getTranslations("nav");
  const role = (homePathFor(viewer).slice(1) as Role) || "parent";
  const org = ["admin", "teacher", "parent"].includes(role) ? await activeMembership(viewer, role) : null;
  const db = await getDb();
  const consents = await db.asUser({ userId: viewer.userId, ip: viewer.ip }, (tx) =>
    tx.query<{ org_name: string; scope: string; action: string; notice_version: string; created_at: Date }>(
      `select o.name as org_name, c.scope, c.action, c.notice_version, c.created_at
       from public.consents c join public.organizations o on o.id = c.org_id
       where c.user_id = $1 order by c.created_at desc limit 30`,
      [viewer.userId],
    ),
  );

  const nav =
    role === "admin"
      ? [{ href: "/admin", label: tn("dashboard"), icon: "home" as const }]
      : role === "teacher"
        ? [{ href: "/teacher", label: tn("today"), icon: "home" as const }]
        : [{ href: "/parent", label: tn("myChildren"), icon: "home" as const }];

  return (
    <AppShell viewer={viewer} org={org} nav={[...nav, { href: "/settings", label: tn("settings"), icon: "settings" }]}>
      <PageHeader title={t("title")} />
      <div className="space-y-6">
        <Card title={t("language")}>
          <p className="mb-3 text-base text-muted">{t("languageIntro")}</p>
          <LanguageSwitch />
        </Card>
        <Card title={t("me")}>
          <ActionForm action={saveMyProfile}>
            <Field name="name" label={t("name")} defaultValue={viewer.fullName ?? ""} autoComplete="name" maxLength={120} required />
            <Field name="phone" type="tel" label={t("phone")} hint={t("phoneHint")} defaultValue={viewer.phone ?? ""} inputMode="tel" maxLength={16} />
            <p className="text-base text-muted">{t("email", { email: viewer.email ?? "" })}</p>
            <SubmitButton>{t("save")}</SubmitButton>
          </ActionForm>
        </Card>
        {consents.length > 0 && (
          <Card title={t("consents")}>
            <ul className="divide-y divide-line text-base">
              {consents.map((c, i) => (
                <li key={i} className="py-2">
                  <span className="font-medium">{t(`scope.${c.scope}`)}</span>: {t(`action.${c.action}`)} · {c.org_name} ·{" "}
                  {formatDate(c.created_at)} · <span className="text-sm text-muted">{c.notice_version}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-muted">{t("withdrawSoon")}</p>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
