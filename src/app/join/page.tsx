import { getTranslations } from "next-intl/server";
import { PublicShell } from "@/components/public-shell";
import { ActionForm, Field, SelectField, SubmitButton } from "@/components/ui/form";
import { buttonClass } from "@/components/ui/button-class";
import { getViewer } from "@/lib/viewer";
import { checkJoinDetails, readJoinDetails, startJoinLogin } from "./actions";

export async function generateMetadata() {
  return { title: (await getTranslations("join"))("title") };
}

/** P1: join with the school code and the child's admission number. */
export default async function JoinPage() {
  const t = await getTranslations("join");
  const viewer = await getViewer();
  const saved = await readJoinDetails();

  return (
    <PublicShell>
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <ol className="mt-4 space-y-2 text-base" aria-label={t("stepsLabel")}>
        {[t("step1"), t("step2"), t("step3")].map((s, i) => (
          <li key={i} className="flex gap-3">
            <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal font-semibold text-white">
              {i + 1}
            </span>
            {s}
          </li>
        ))}
      </ol>

      {!viewer ? (
        <div className="mt-6 rounded-xl border border-line bg-paper p-5">
          <p className="text-base">{t("loginFirst")}</p>
          <form action={startJoinLogin} className="mt-4">
            <button className={buttonClass("primary")}>{t("continueEmail")}</button>
          </form>
        </div>
      ) : (
        <div className="mt-6 rounded-xl border border-line bg-paper p-5">
          <ActionForm action={checkJoinDetails}>
            <Field name="code" label={t("code")} hint={t("codeHint")} defaultValue={saved?.code} maxLength={6} autoComplete="off" required />
            <Field name="admissionNo" label={t("admissionNo")} hint={t("admissionHint")} defaultValue={saved?.admissionNo} maxLength={30} required />
            <SelectField
              name="relationship"
              label={t("relationship")}
              defaultValue={saved?.relationship ?? ""}
              required
              options={[
                { value: "", label: t("choose") },
                { value: "mother", label: t("mother") },
                { value: "father", label: t("father") },
                { value: "guardian", label: t("guardian") },
              ]}
            />
            <Field name="name" label={t("yourName")} defaultValue={saved?.name ?? viewer.fullName ?? ""} autoComplete="name" maxLength={120} required />
            <Field name="phone" type="tel" label={t("phone")} hint={t("phoneHint")} defaultValue={saved?.phone ?? viewer.phone ?? ""} autoComplete="tel" inputMode="tel" maxLength={16} />
            <SubmitButton>{t("next")}</SubmitButton>
          </ActionForm>
        </div>
      )}
      <p className="mt-6 text-base text-muted">{t("noAdmission")}</p>
    </PublicShell>
  );
}
