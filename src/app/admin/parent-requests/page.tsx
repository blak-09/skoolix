import { getTranslations } from "next-intl/server";
import { inArea, requireArea } from "@/lib/area";
import { listParentRequests } from "@/lib/data/admin";
import { PageHeader } from "@/components/ui/basics";
import { ParentRequests } from "@/components/parent-requests";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("parentRequests") };
}

export default async function AdminParentRequestsPage() {
  if (!(await requireArea("admin"))) return null;
  const t = await getTranslations("links");
  const rows = await inArea("admin", (tx, { org }) => listParentRequests(tx, org.org_id));
  return (
    <>
      <PageHeader title={t("title")} intro={t("introAdmin")} />
      <ParentRequests rows={rows} canRevoke />
    </>
  );
}
