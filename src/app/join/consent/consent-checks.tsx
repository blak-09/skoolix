"use client";

import { useTranslations } from "next-intl";
import { useFormState } from "@/components/ui/form";

export function ConsentChecks() {
  const t = useTranslations();
  const err = useFormState().fieldErrors?.acceptNotice;
  return (
    <div className="space-y-4">
      <div>
        <label className="flex items-start gap-3 text-base font-medium">
          <input
            type="checkbox"
            name="acceptNotice"
            required
            aria-invalid={err ? true : undefined}
            aria-describedby={err ? "accept-err" : undefined}
            className="mt-1 h-6 w-6 shrink-0"
          />
          <span>{t("consent.acceptNotice")}</span>
        </label>
        {err && (
          <p id="accept-err" className="mt-1 pl-9 text-sm font-medium text-danger">
            {t(err as never)}
          </p>
        )}
      </div>
      <fieldset className="space-y-3 rounded-lg border border-line p-4">
        <legend className="px-1 text-base font-semibold">{t("consent.optionalTitle")}</legend>
        <label className="flex items-start gap-3 text-base">
          <input type="checkbox" name="aiChecking" className="mt-1 h-6 w-6 shrink-0" />
          <span>{t("consent.aiChecking")}</span>
        </label>
        <label className="flex items-start gap-3 text-base">
          <input type="checkbox" name="whatsapp" className="mt-1 h-6 w-6 shrink-0" />
          <span>{t("consent.whatsapp")}</span>
        </label>
        <p className="text-sm text-muted">{t("consent.optionalNote")}</p>
      </fieldset>
    </div>
  );
}
