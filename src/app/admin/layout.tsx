import { getTranslations } from "next-intl/server";
import { AccessDenied, AppShell } from "@/components/app-shell";
import { requireArea } from "@/lib/area";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const ctx = await requireArea("admin");
  if (!ctx) return <AccessDenied />;
  const t = await getTranslations("nav");
  return (
    <AppShell
      viewer={ctx.viewer}
      org={ctx.org}
      nav={[
        { href: "/admin", label: t("dashboard"), icon: "home" },
        { href: "/admin/students", label: t("students"), icon: "child" },
        { href: "/admin/parent-requests", label: t("parentRequests"), icon: "inbox" },
        { href: "/admin/teachers", label: t("teachers"), icon: "users" },
        { href: "/admin/groups", label: ctx.org.org_type === "school" ? t("classes") : t("batches"), icon: "layers" },
        { href: "/admin/setup", label: t("setup"), icon: "palette" },
        { href: "/settings", label: t("settings"), icon: "settings" },
      ]}
    >
      {children}
    </AppShell>
  );
}
