import { getTranslations } from "next-intl/server";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { buttonClass } from "@/components/ui/button-class";
import { Badge, EmptyState } from "@/components/ui/basics";
import type { GroupRow } from "@/lib/data/admin";
import { addGroups, deleteGroup, setClassTeacher } from "../actions";

/** Quick add: tick classes 6 to 12, type sections "A, B" -> 6 A, 6 B, 7 A ... (PRD FR-03). */
export async function AddGroupsForm({ isSchool }: { isSchool: boolean }) {
  const t = await getTranslations("groups");
  const tc = await getTranslations("common");
  if (!isSchool) {
    return (
      <ActionForm action={addGroups}>
        <Field name="name" label={t("batchName")} hint={t("batchNameHint")} maxLength={60} required />
        <Field name="level" label={t("classLevelOptional")} inputMode="numeric" maxLength={2} />
        <SubmitButton>{tc("add")}</SubmitButton>
      </ActionForm>
    );
  }
  return (
    <ActionForm action={addGroups}>
      <fieldset>
        <legend className="mb-2 text-base font-medium">{t("pickClasses")}</legend>
        <div className="flex flex-wrap gap-2">
          {[6, 7, 8, 9, 10, 11, 12].map((n) => (
            <label key={n} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-paper px-4 text-base has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white">
              <input type="checkbox" name="levels" value={n} className="h-5 w-5" />
              {t("classN", { n })}
            </label>
          ))}
        </div>
      </fieldset>
      <Field name="sections" label={t("sections")} hint={t("sectionsHint")} defaultValue="A, B" maxLength={60} required />
      <SubmitButton>{t("createSections")}</SubmitButton>
    </ActionForm>
  );
}

export async function GroupList({
  groups,
  staff,
  isSchool,
  showTeacher,
}: {
  groups: GroupRow[];
  staff: { user_id: string; label: string }[];
  isSchool: boolean;
  showTeacher: boolean;
}) {
  const t = await getTranslations("groups");
  const tc = await getTranslations("common");
  if (groups.length === 0) {
    return <EmptyState title={isSchool ? t("emptySections") : t("emptyBatches")} body={t("emptyBody")} />;
  }
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-paper">
      {groups.map((g) => (
        <li key={g.id} className="flex flex-wrap items-center gap-3 p-4">
          <div className="min-w-32 flex-1">
            <p className="font-display text-lg font-semibold text-navy">{g.name}</p>
            <p className="text-sm text-muted">{t("studentCount", { n: g.students })}</p>
          </div>
          {showTeacher && (
            <form action={setClassTeacher} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="groupId" value={g.id} />
              <label className="sr-only" htmlFor={`ct-${g.id}`}>
                {t("classTeacherFor", { group: g.name })}
              </label>
              <select
                id={`ct-${g.id}`}
                name="teacherId"
                defaultValue={g.class_teacher_id ?? ""}
                className="min-h-11 rounded-lg border border-line bg-paper px-3 text-base"
              >
                <option value="">{t("noClassTeacher")}</option>
                {staff.map((s) => (
                  <option key={s.user_id} value={s.user_id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <button type="submit" className={buttonClass("secondary")}>
                {tc("save")}
              </button>
            </form>
          )}
          {!showTeacher && g.class_teacher_name && <Badge tone="info">{t("classTeacherIs", { name: g.class_teacher_name })}</Badge>}
          {g.students === 0 && (
            <form action={deleteGroup}>
              <input type="hidden" name="groupId" value={g.id} />
              <button type="submit" className={buttonClass("ghost")} aria-label={tc("removeItem", { item: g.name })}>
                {tc("remove")}
              </button>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}
