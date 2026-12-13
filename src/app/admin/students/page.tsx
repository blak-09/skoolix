import { getTranslations } from "next-intl/server";
import { inArea, currentYearId, requireArea } from "@/lib/area";
import { listGroups, listStudents } from "@/lib/data/admin";
import { ActionForm, Field, SelectField, SubmitButton } from "@/components/ui/form";
import { buttonClass } from "@/components/ui/button-class";
import { Badge, Card, EmptyState, LinkButton, PageHeader } from "@/components/ui/basics";
import { addStudent, setStudentStatus } from "../actions";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("students") };
}

/** A4: students with search and class filter; add one, or import a CSV. */
export default async function StudentsPage({ searchParams }: PageProps<"/admin/students">) {
  if (!(await requireArea("admin"))) return null;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const groupId = typeof sp.group === "string" && /^[0-9a-f-]{36}$/.test(sp.group) ? sp.group : "";
  const t = await getTranslations("students");
  const tc = await getTranslations("common");
  const { students, groups } = await inArea("admin", async (tx, { org }) => {
    const yearId = await currentYearId(tx, org.org_id);
    if (!yearId) return { students: [], groups: [] };
    return {
      students: await listStudents(tx, org.org_id, yearId, { q, groupId }),
      groups: await listGroups(tx, org.org_id, yearId),
    };
  });

  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} action={<LinkButton href="/admin/students/import">{t("importCsv")}</LinkButton>} />

      <form role="search" className="mb-4 flex flex-wrap items-end gap-3" action="/admin/students">
        <div className="min-w-56 flex-1 space-y-1">
          <label htmlFor="q" className="block text-base font-medium">{t("search")}</label>
          <input id="q" name="q" defaultValue={q} className="block min-h-11 w-full rounded-lg border border-line bg-paper px-3 text-base" />
        </div>
        <div className="space-y-1">
          <label htmlFor="group" className="block text-base font-medium">{t("class")}</label>
          <select id="group" name="group" defaultValue={groupId} className="block min-h-11 rounded-lg border border-line bg-paper px-3 text-base">
            <option value="">{t("allClasses")}</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </div>
        <button type="submit" className={buttonClass("secondary")}>{t("filter")}</button>
      </form>

      {students.length === 0 ? (
        <EmptyState
          title={q || groupId ? t("noMatch") : t("empty")}
          body={q || groupId ? undefined : t("emptyBody")}
          action={!q && !groupId ? <LinkButton href="/admin/students/import">{t("importCsv")}</LinkButton> : undefined}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-paper">
          <table className="w-full min-w-[640px] text-left text-base">
            <caption className="sr-only">{t("title")}</caption>
            <thead className="border-b border-line text-sm text-muted">
              <tr>
                <th scope="col" className="p-3">{t("name")}</th>
                <th scope="col" className="p-3">{t("admissionNo")}</th>
                <th scope="col" className="p-3">{t("class")}</th>
                <th scope="col" className="p-3">{t("parents")}</th>
                <th scope="col" className="p-3">{t("status")}</th>
                <th scope="col" className="p-3"><span className="sr-only">{tc("actions")}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {students.map((s) => (
                <tr key={s.id}>
                  <td className="p-3 font-medium">{s.full_name}</td>
                  <td className="p-3 font-mono">{s.admission_no}</td>
                  <td className="p-3">{s.group_name ?? "—"}</td>
                  <td className="p-3">
                    {s.parents_approved > 0 && <Badge tone="success">{t("parentsLinked", { n: s.parents_approved })}</Badge>}{" "}
                    {s.parents_pending > 0 && <Badge tone="warning">{t("parentsPending", { n: s.parents_pending })}</Badge>}
                    {s.parents_approved + s.parents_pending === 0 && <span className="text-muted">—</span>}
                  </td>
                  <td className="p-3">
                    {s.status === "active" ? <Badge tone="success">{t("active")}</Badge> : <Badge tone="neutral">{t("left")}</Badge>}
                  </td>
                  <td className="p-3 text-right">
                    <form action={setStudentStatus}>
                      <input type="hidden" name="studentId" value={s.id} />
                      <input type="hidden" name="status" value={s.status === "active" ? "left" : "active"} />
                      <button type="submit" className={buttonClass("ghost")}>
                        {s.status === "active" ? t("markLeft") : t("markActive")}
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Card title={t("addOne")} className="mt-6">
        {groups.length === 0 ? (
          <p className="text-base text-muted">{t("needGroups")}</p>
        ) : (
          <ActionForm action={addStudent} className="grid gap-4 sm:grid-cols-2">
            <Field name="name" label={t("name")} maxLength={120} required />
            <Field name="admissionNo" label={t("admissionNo")} maxLength={30} required />
            <SelectField
              name="groupId"
              label={t("class")}
              required
              options={[{ value: "", label: tc("choose") }, ...groups.map((g) => ({ value: g.id, label: g.name }))]}
            />
            <Field name="rollNo" label={t("rollNo")} maxLength={10} />
            <div className="sm:col-span-2">
              <SubmitButton>{t("add")}</SubmitButton>
            </div>
          </ActionForm>
        )}
      </Card>
    </>
  );
}
