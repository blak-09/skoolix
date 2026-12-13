import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PublicShell } from "@/components/public-shell";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { Notice } from "@/components/ui/basics";
import { readDevCode, readLoginEmail, verifyCode } from "../actions";

export async function generateMetadata() {
  return { title: (await getTranslations("login"))("verifyTitle") };
}

export default async function VerifyPage() {
  const email = await readLoginEmail();
  if (!email) redirect("/login");
  const t = await getTranslations("login");
  const devCode = await readDevCode();
  return (
    <PublicShell>
      <h1 className="text-2xl font-bold">{t("verifyTitle")}</h1>
      <p className="mt-1 text-base text-muted">{t("verifyIntro", { email })}</p>
      {devCode && (
        <div className="mt-4">
          <Notice tone="warning">
            {t("demoCode")} <strong data-testid="demo-code" className="font-mono text-lg tracking-widest">{devCode}</strong>
          </Notice>
        </div>
      )}
      <div className="mt-6 rounded-xl border border-line bg-paper p-5">
        <ActionForm action={verifyCode}>
          <Field
            name="code"
            label={t("code")}
            hint={t("codeHint")}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            autoFocus
          />
          <SubmitButton>{t("verify")}</SubmitButton>
        </ActionForm>
      </div>
      <p className="mt-6 text-base">
        <Link href="/login" className="font-semibold text-teal underline underline-offset-4">
          {t("useOtherEmail")}
        </Link>
      </p>
    </PublicShell>
  );
}
