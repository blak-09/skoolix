import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { inArea, requireArea } from "@/lib/area";
import { groupRoster, myGroups } from "@/lib/data/teacher";
import { Badge, EmptyState, PageHeader } from "@/components/ui/basics";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("myClasses") };
}

/** T2: my classes, class teacher's own section first, with the student list. */
export default async function TeacherClasses({ searchParams }: PageProps<"/teacher/classes">) {
  if (!(await requireArea("teacher"))) return null;
  const sp = await searchParams;
  const t = await getTranslations("teacher");
  const { groups, selected, roster } = await inArea("teacher", async (tx, { org, viewer }) => {
    const groups = await myGroups(tx, viewer.userId, org.org_id);
    const selected = groups.find((g) => g.group_id === sp.group) ?? groups[0] ?? null;
    return { groups, selected, roster: selected ? await groupRoster(tx, selected.group_id) : [] };
  });

  if (!selected) return <EmptyState title={t("noClasses")} body={t("noClassesBody")} />;

  return (
    <>
      <PageHeader title={t("myClasses")} />
      <nav aria-label={t("myClasses")} className="mb-4 flex flex-wrap gap-2">
        {groups.map((g) => (
          <Link
            key={g.group_id}
            href={`/teacher/classes?group=${g.group_id}`}
            aria-current={g.group_id === selected.group_id ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 text-base font-medium ${
              g.group_id === selected.group_id ? "border-brand bg-brand text-white" : "border-line bg-paper text-navy"
            }`}
          >
            {g.group_name}
          </Link>
        ))}
      </nav>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="text-xl font-semibold">{selected.group_name}</h2>
        {selected.is_class_teacher && <Badge tone="info">{t("classTeacher")}</Badge>}
        {selected.subjects && <span className="text-base text-muted">· {selected.subjects}</span>}
      </div>
      {roster.length === 0 ? (
        <EmptyState title={t("emptyRoster")} body={t("emptyRosterBody")} />
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-paper">
          {roster.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 p-3">
              <span className="w-10 font-mono text-muted">{s.roll_no ?? "—"}</span>
              <span className="min-w-40 flex-1 text-base font-medium">{s.full_name}</span>
              <span className="font-mono text-sm text-muted">{s.admission_no}</span>
              {s.parents > 0 ? (
                <Badge tone="success">{t("parentsJoined", { n: s.parents })}</Badge>
              ) : (
                <Badge tone="neutral">{t("noParentYet")}</Badge>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
