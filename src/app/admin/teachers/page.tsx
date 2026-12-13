import { getTranslations } from "next-intl/server";
import { inArea, currentYearId, requireArea } from "@/lib/area";
import { listAssignments, listGroups, listPendingInvites, listStaff, listSubjects, listTeachers } from "@/lib/data/admin";
import { formatDate } from "@/lib/format";
import { ActionForm, SelectField, SubmitButton } from "@/components/ui/form";
import { buttonClass } from "@/components/ui/button-class";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/basics";
import { InviteField } from "./invite-field";
import { addAssignment, inviteTeachers, removeAssignment, revokeInvite, setTeacherStatus } from "../actions";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("teachers") };
}

/** A5: teachers, invitations, and who teaches which subject in which class. */
export default async function TeachersPage() {
  if (!(await requireArea("admin"))) return null;
  const t = await getTranslations("teachers");
  const tc = await getTranslations("common");
  const d = await inArea("admin", async (tx, { org }) => {
    const yearId = await currentYearId(tx, org.org_id);
    return {
      teachers: await listTeachers(tx, org.org_id),
      invites: await listPendingInvites(tx, org.org_id),
      assignments: await listAssignments(tx, org.org_id),
      staff: await listStaff(tx, org.org_id),
      groups: yearId ? await listGroups(tx, org.org_id, yearId) : [],
      subjects: await listSubjects(tx, org.org_id),
    };
  });

  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <div className="space-y-6">
        <Card title={t("inviteTitle")}>
          <ActionForm action={inviteTeachers}>
            <InviteField />
            <SubmitButton>{t("sendInvites")}</SubmitButton>
          </ActionForm>
        </Card>

        <Card title={t("listTitle")}>
          {d.teachers.length === 0 && d.invites.length === 0 ? (
            <EmptyState title={t("empty")} body={t("emptyBody")} />
          ) : (
            <ul className="divide-y divide-line">
              {d.teachers.map((m) => (
                <li key={m.user_id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-48 flex-1">
                    <p className="font-semibold">{m.name ?? m.email}</p>
                    <p className="text-sm text-muted">
                      {m.email}
                      {m.class_teacher_of && <> · {t("classTeacherOf", { groups: m.class_teacher_of })}</>}
                    </p>
                  </div>
                  {m.status === "active" ? <Badge tone="success">{t("active")}</Badge> : <Badge tone="neutral">{t("disabled")}</Badge>}
                  <form action={setTeacherStatus}>
                    <input type="hidden" name="userId" value={m.user_id} />
                    <input type="hidden" name="status" value={m.status === "active" ? "disabled" : "active"} />
                    <button type="submit" className={buttonClass("secondary")}>
                      {m.status === "active" ? t("disable") : t("enable")}
                    </button>
                  </form>
                </li>
              ))}
              {d.invites.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-48 flex-1">
                    <p className="font-semibold">{i.email}</p>
                    <p className="text-sm text-muted">{t("invitedOn", { date: formatDate(i.created_at) })}</p>
                  </div>
                  <Badge tone="warning">{t("invited")}</Badge>
                  <form action={revokeInvite}>
                    <input type="hidden" name="inviteId" value={i.id} />
                    <button type="submit" className={buttonClass("ghost")}>
                      {t("cancelInvite")}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={t("assignTitle")}>
          {d.staff.length === 0 || d.groups.length === 0 ? (
            <p className="text-base text-muted">{t("assignNeeds")}</p>
          ) : (
            <ActionForm action={addAssignment} className="grid gap-4 sm:grid-cols-4 sm:items-end">
              <SelectField
                name="teacherId"
                label={t("teacher")}
                options={[{ value: "", label: tc("choose") }, ...d.staff.map((s) => ({ value: s.user_id, label: s.label }))]}
              />
              <SelectField
                name="groupId"
                label={t("group")}
                options={[{ value: "", label: tc("choose") }, ...d.groups.map((g) => ({ value: g.id, label: g.name }))]}
              />
              <SelectField
                name="subjectId"
                label={t("subject")}
                options={[{ value: "", label: tc("choose") }, ...d.subjects.map((s) => ({ value: s.id, label: s.name }))]}
              />
              <SubmitButton>{t("assign")}</SubmitButton>
            </ActionForm>
          )}
          {d.assignments.length > 0 && (
            <table className="mt-6 w-full text-left text-base">
              <caption className="sr-only">{t("assignTitle")}</caption>
              <thead className="text-sm text-muted">
                <tr>
                  <th scope="col" className="py-2">{t("group")}</th>
                  <th scope="col" className="py-2">{t("subject")}</th>
                  <th scope="col" className="py-2">{t("teacher")}</th>
                  <th scope="col" className="py-2"><span className="sr-only">{tc("actions")}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {d.assignments.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 font-medium">{a.group_name}</td>
                    <td className="py-2">{a.subject}</td>
                    <td className="py-2">{a.teacher}</td>
                    <td className="py-2 text-right">
                      <form action={removeAssignment}>
                        <input type="hidden" name="assignmentId" value={a.id} />
                        <button type="submit" className={buttonClass("ghost")} aria-label={tc("removeItem", { item: `${a.group_name} ${a.subject}` })}>
                          {tc("remove")}
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </>
  );
}
