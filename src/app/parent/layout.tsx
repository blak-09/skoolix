import { getTranslations } from "next-intl/server";
import { AccessDenied, AppShell } from "@/components/app-shell";
import { requireArea } from "@/lib/area";

export default async function ParentLayout({ children }: LayoutProps<"/parent">) {
  const ctx = await requireArea("parent");
  if (!ctx) return <AccessDenied />;
  const t = await getTranslations("nav");
  return (
    <AppShell
      viewer={ctx.viewer}
      org={ctx.org}
      nav={[
        { href: "/parent", label: t("myChildren"), icon: "home" },
        { href: "/join", label: t("addChild"), icon: "plus" },
        { href: "/settings", label: t("settings"), icon: "settings" },
      ]}
    >
      {children}
    </AppShell>
  );
}
