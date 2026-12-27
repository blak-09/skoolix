"use client";

import { useTranslations } from "next-intl";
import { Field, Input } from "@/components/ui/field";
import { sendCode, verifyCode } from "@/app/(live)/login/actions";
import { ActionForm } from "./action-form";

export function EmailForm() {
  const t = useTranslations("live.login");
  const e = useTranslations("live.errors");
  return (
    <ActionForm action={sendCode} submit={t("sendCode")}>
      {(s) => (
        <Field label={t("email")} error={s.fieldErrors?.email ? e(s.fieldErrors.email) : undefined} required>
          <Input name="email" type="email" autoComplete="email" inputMode="email" required autoFocus />
        </Field>
      )}
    </ActionForm>
  );
}

export function CodeForm() {
  const t = useTranslations("live.login");
  const e = useTranslations("live.errors");
  return (
    <ActionForm action={verifyCode} submit={t("verify")}>
      {(s) => (
        <Field label={t("code")} hint={t("codeHint")} error={s.fieldErrors?.code ? e(s.fieldErrors.code) : undefined} required>
          <Input name="code" inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={10} required autoFocus className="font-mono text-xl tracking-[0.3em]" />
        </Field>
      )}
    </ActionForm>
  );
}
