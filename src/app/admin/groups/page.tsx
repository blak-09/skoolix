import { getTranslations } from "next-intl/server";
import { inArea, currentYearId, requireArea } from "@/lib/area";
import { listGroups, listStaff } from "@/lib/data/admin";
import { Card, PageHeader } from "@/components/ui/basics";
import { AddGroupsForm, GroupList } from "./group-parts";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("classes") };
}

export default async function GroupsPage() {
  const ctx = await requireArea("admin");
  if (!ctx) return null;
  const isSchool = ctx.org.org_type === "school";
  const t = await getTranslations("groups");
  const { groups, staff } = await inArea("admin", async (tx, { org }) => {
    const yearId = await currentYearId(tx, org.org_id);
    return { groups: yearId ? await listGroups(tx, org.org_id, yearId) : [], staff: await listStaff(tx, org.org_id) };
  });
  return (
    <>
      <PageHeader title={isSchool ? t("titleSchool") : t("titleCoaching")} intro={t("intro")} />
      <div className="space-y-6">
        <GroupList groups={groups} staff={staff} isSchool={isSchool} showTeacher />
        <Card title={isSchool ? t("addSections") : t("addBatch")}>
          <AddGroupsForm isSchool={isSchool} />
        </Card>
      </div>
    </>
  );
}
