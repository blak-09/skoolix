import { getTranslations } from "next-intl/server";
import { LiveShell, NoAccess } from "@/components/live/live-shell";
import { liveArea } from "@/server/live";

export const dynamic = "force-dynamic";

export default async function TeacherLiveLayout({ children }: { children: React.ReactNode }) {
  const area = await liveArea("teacher");
  if (!area) return <NoAccess />;
  const t = await getTranslations("live.teacher");
  const records = await getTranslations("live.records");
  return (
    <LiveShell role={area.org.role} orgName={area.org.org_name} links={[{ href:"/live/directory?role=teacher", label:"Students" }, { href: "/live/teacher", label: t("navWork") }, { href: "/live/teacher/records", label: records("title") }]}>
      {children}
    </LiveShell>
  );
}
