import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { inArea, currentYearId, requireArea } from "@/lib/area";
import { listGroups, listSubjects } from "@/lib/data/admin";
import { formatDate } from "@/lib/format";
import { ActionForm, Field, SelectField, SubmitButton } from "@/components/ui/form";
import { buttonClass } from "@/components/ui/button-class";
import { Card, PageHeader } from "@/components/ui/basics";
import { BrandingForm } from "./branding-form";
import { AddGroupsForm, GroupList } from "../groups/group-parts";
import { addSubject, deleteSubject, finishSetup, saveProfile, saveYear } from "../actions";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("setup") };
}

const STEPS = ["profile", "branding", "year", "groups", "subjects"] as const;

/** A1/A3: the five-step setup. Every step saves on its own; steps can be left and resumed. */
export default async function SetupPage({ searchParams }: PageProps<"/admin/setup">) {
  if (!(await requireArea("admin"))) return null;
  const sp = await searchParams;
  const step = Math.min(Math.max(Number(sp.step) || 1, 1), 5);
  const t = await getTranslations("setup");
  const tc = await getTranslations("common");

  const data = await inArea("admin", async (tx, { org }) => {
    const [o] = await tx.query<{ name: string; type: string; primary_color: string; has_logo: boolean }>(
      "select name, type, primary_color, logo is not null as has_logo from public.organizations where id = $1",
      [org.org_id],
    );
    const yearId = await currentYearId(tx, org.org_id);
    const [year] = yearId
      ? await tx.query<{ label: string; starts_on: string; ends_on: string }>(
          "select label, to_char(starts_on, 'YYYY-MM-DD') as starts_on, to_char(ends_on, 'YYYY-MM-DD') as ends_on from public.academic_years where id = $1",
          [yearId],
        )
      : [];
    return {
      org,
      o,
      year,
      groups: yearId ? await listGroups(tx, org.org_id, yearId) : [],
      subjects: await listSubjects(tx, org.org_id),
    };
  });
  const isSchool = data.o.type === "school";

  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <nav aria-label={t("stepsLabel")} className="mb-6">
        <ol className="flex flex-wrap gap-2">
          {STEPS.map((s, i) => (
            <li key={s}>
              <Link
                href={`/admin/setup?step=${i + 1}`}
                aria-current={step === i + 1 ? "step" : undefined}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-base font-medium ${
                  step === i + 1 ? "border-brand bg-brand text-white" : "border-line bg-paper text-navy"
                }`}
              >
                <span aria-hidden="true">{i + 1}</span>
                {t(`steps.${s}`)}
              </Link>
            </li>
          ))}
        </ol>
      </nav>

      {step === 1 && (
        <Card title={t("steps.profile")}>
          <ActionForm action={saveProfile}>
            <Field name="name" label={t("orgName")} defaultValue={data.o.name} required maxLength={120} />
            <SelectField
              name="type"
              label={t("orgType")}
              defaultValue={data.o.type}
              options={[
                { value: "school", label: t("typeSchool") },
                { value: "coaching", label: t("typeCoaching") },
              ]}
              hint={t("orgTypeHint")}
            />
            <SubmitButton>{tc("saveAndContinue")}</SubmitButton>
          </ActionForm>
        </Card>
      )}

      {step === 2 && (
        <Card title={t("steps.branding")}>
          <BrandingForm color={data.o.primary_color} hasLogo={data.o.has_logo} orgId={data.org.org_id} orgName={data.o.name} />
        </Card>
      )}

      {step === 3 && (
        <Card title={t("steps.year")}>
          {data.year && (
            <p className="mb-4 text-base">
              {t("yearNow", { label: data.year.label, start: formatDate(data.year.starts_on), end: formatDate(data.year.ends_on) })}
            </p>
          )}
          <ActionForm action={saveYear}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="startsOn" type="date" label={t("yearStart")} defaultValue={data.year?.starts_on} required />
              <Field name="endsOn" type="date" label={t("yearEnd")} defaultValue={data.year?.ends_on} required />
            </div>
            <p className="text-sm text-muted">{t("yearHint")}</p>
            <SubmitButton>{tc("save")}</SubmitButton>
          </ActionForm>
        </Card>
      )}

      {step === 4 && (
        <div className="space-y-6">
          <Card title={isSchool ? t("addSections") : t("addBatch")}>
            <AddGroupsForm isSchool={isSchool} />
          </Card>
          <GroupList groups={data.groups} staff={[]} isSchool={isSchool} showTeacher={false} />
        </div>
      )}

      {step === 5 && (
        <div className="space-y-6">
          <Card title={t("steps.subjects")}>
            <ul className="mb-4 flex flex-wrap gap-2">
              {data.subjects.map((s) => (
                <li key={s.id} className="flex items-center gap-1 rounded-full border border-line bg-cream py-1 pl-4 pr-1 text-base">
                  {s.name}
                  {s.in_use === 0 && (
                    <form action={deleteSubject}>
                      <input type="hidden" name="subjectId" value={s.id} />
                      <button
                        type="submit"
                        className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-paper hover:text-danger"
                        aria-label={tc("removeItem", { item: s.name })}
                      >
                        ✕
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
            <ActionForm action={addSubject} className="flex flex-wrap items-end gap-3">
              <div className="min-w-56 flex-1">
                <Field name="name" label={t("newSubject")} maxLength={60} required />
              </div>
              <SubmitButton>{tc("add")}</SubmitButton>
            </ActionForm>
          </Card>
          <form action={finishSetup}>
            <button className={buttonClass("primary")}>{t("finish")}</button>
          </form>
        </div>
      )}
    </>
  );
}
