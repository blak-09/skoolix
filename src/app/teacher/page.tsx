import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { inArea, requireArea } from "@/lib/area";
import { myGroups } from "@/lib/data/teacher";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/basics";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("today") };
}

/** T1 "Today": what needs doing first. Week 1 shows classes and parent requests. */
export default async function TeacherToday() {
  if (!(await requireArea("teacher"))) return null;
  const t = await getTranslations("teacher");
  const { groups, pending, name } = await inArea("teacher", async (tx, { org, viewer }) => {
    const [{ n }] = await tx.query<{ n: number }>(
      "select count(*)::int as n from public.parent_links where org_id = $1 and status = 'pending'",
      [org.org_id],
    );
    return { groups: await myGroups(tx, viewer.userId, org.org_id), pending: n, name: viewer.fullName };
  });
  const isNew = groups.length === 0;

  return (
    <>
      <PageHeader title={name ? t("hello", { name }) : t("helloNoName")} intro={t("todayIntro")} />

      {pending > 0 && (
        <Link
          href="/teacher/parent-requests"
          className="mb-6 flex min-h-14 items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning-bg p-4 text-warning"
        >
          <span className="text-base font-semibold">{t("pendingParents", { n: pending })}</span>
          <span aria-hidden="true">→</span>
        </Link>
      )}

      {isNew ? (
        <Card title={t("firstDayTitle")}>
          <ol className="list-decimal space-y-2 pl-6 text-base">
            <li>{t("firstDay1")}</li>
            <li>{t("firstDay2")}</li>
            <li>{t("firstDay3")}</li>
          </ol>
        </Card>
      ) : (
        <section aria-labelledby="classes-title">
          <h2 id="classes-title" className="mb-3 text-xl font-semibold">
            {t("myClasses")}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {groups.map((g) => (
              <li key={g.group_id}>
                <Link href={`/teacher/classes?group=${g.group_id}`} className="block rounded-xl border border-line bg-paper p-4 hover:border-navy">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xl font-bold text-navy">{g.group_name}</span>
                    {g.is_class_teacher && <Badge tone="info">{t("classTeacher")}</Badge>}
                  </div>
                  <p className="mt-1 text-base text-muted">{g.subjects ?? t("noSubject")}</p>
                  <p className="text-sm text-muted">{t("studentCount", { n: g.students })}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-6">
        <EmptyState title={t("comingTitle")} body={t("comingBody")} />
      </div>
    </>
  );
}
