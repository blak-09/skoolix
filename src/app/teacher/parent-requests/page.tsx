import { getTranslations } from "next-intl/server";
import { inArea, requireArea } from "@/lib/area";
import { listParentRequests } from "@/lib/data/admin";
import { PageHeader } from "@/components/ui/basics";
import { ParentRequests } from "@/components/parent-requests";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("parentRequests") };
}

/** Class teachers approve parents of their own section (RLS shows only those). */
export default async function TeacherParentRequestsPage() {
  if (!(await requireArea("teacher"))) return null;
  const t = await getTranslations("links");
  const rows = await inArea("teacher", (tx, { org }) => listParentRequests(tx, org.org_id));
  return (
    <>
      <PageHeader title={t("title")} intro={t("introTeacher")} />
      <ParentRequests rows={rows} canRevoke={false} />
    </>
  );
}
