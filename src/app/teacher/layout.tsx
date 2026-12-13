import { getTranslations } from "next-intl/server";
import { AccessDenied, AppShell } from "@/components/app-shell";
import { requireArea } from "@/lib/area";

export default async function TeacherLayout({ children }: LayoutProps<"/teacher">) {
  const ctx = await requireArea("teacher");
  if (!ctx) return <AccessDenied />;
  const t = await getTranslations("nav");
  return (
    <AppShell
      viewer={ctx.viewer}
      org={ctx.org}
      nav={[
        { href: "/teacher", label: t("today"), icon: "home" },
        { href: "/teacher/classes", label: t("myClasses"), icon: "layers" },
        { href: "/teacher/parent-requests", label: t("parentRequests"), icon: "inbox" },
        { href: "/settings", label: t("settings"), icon: "settings" },
      ]}
    >
      {children}
    </AppShell>
  );
}
