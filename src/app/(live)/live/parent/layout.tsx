import { getTranslations } from "next-intl/server";
import { LiveShell, NoAccess } from "@/components/live/live-shell";
import { liveArea } from "@/server/live";

export const dynamic = "force-dynamic";

export default async function ParentLiveLayout({ children }: { children: React.ReactNode }) {
  const area = await liveArea("parent");
  if (!area) return <NoAccess />;
  const t = await getTranslations("live.parent");
  return (
    <LiveShell orgName={area.org.org_name} links={[{ href: "/live/parent", label: t("navHome") }]}>
      {children}
    </LiveShell>
  );
}
