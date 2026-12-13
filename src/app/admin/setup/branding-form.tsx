"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { accessibleBrand, contrastRatio, isHexColor } from "@/lib/color";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { saveBranding } from "../actions";

/** Colour and logo, with a live preview and contrast check (PRD A3, FR-02). */
export function BrandingForm({ color, hasLogo, orgId, orgName }: { color: string; hasLogo: boolean; orgId: string; orgName: string }) {
  const t = useTranslations("setup");
  const tc = useTranslations("common");
  const [value, setValue] = useState(color.toUpperCase());
  const valid = isHexColor(value);
  const ratio = valid ? contrastRatio(value, "#FFFFFF") : 0;
  const used = valid ? accessibleBrand(value) : "#15707A";

  return (
    <ActionForm action={saveBranding}>
      <div className="space-y-1">
        <label htmlFor="brand-color" className="block text-base font-medium">
          {t("color")}
        </label>
        <div className="flex items-center gap-3">
          <input
            id="brand-color-picker"
            type="color"
            value={valid ? value : "#15707A"}
            onChange={(e) => setValue(e.target.value.toUpperCase())}
            className="h-11 w-16 cursor-pointer rounded-lg border border-line bg-paper"
            aria-label={t("colorPicker")}
          />
          <input
            id="brand-color"
            name="color"
            value={value}
            onChange={(e) => setValue(e.target.value.trim().toUpperCase())}
            maxLength={7}
            className="min-h-11 w-36 rounded-lg border border-line bg-paper px-3 font-mono text-base"
            aria-describedby="contrast-note"
          />
        </div>
        <p id="contrast-note" role="status" className={`text-sm ${ratio >= 4.5 ? "text-success" : "text-warning"}`}>
          {!valid ? t("colorInvalid") : ratio >= 4.5 ? t("contrastOk", { ratio: ratio.toFixed(1) }) : t("contrastFixed", { ratio: ratio.toFixed(1) })}
        </p>
      </div>

      <div aria-hidden="true" className="rounded-xl border border-line bg-cream p-4">
        <p className="mb-2 text-sm font-semibold text-muted">{t("preview")}</p>
        <div className="flex items-center gap-3 rounded-lg bg-paper p-3">
          {hasLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/logo/${orgId}`} alt="" className="h-10 w-10 rounded-lg object-contain" />
          ) : (
            <span className="flex h-10 w-10 items-center justify-center rounded-lg font-display text-lg font-bold text-white" style={{ background: used }}>
              {orgName.slice(0, 1)}
            </span>
          )}
          <span className="font-display text-lg font-bold text-navy">{orgName}</span>
          <span className="ml-auto rounded-lg px-4 py-2 font-semibold text-white" style={{ background: used }}>
            {t("previewButton")}
          </span>
        </div>
      </div>

      <Field name="logo" type="file" accept="image/png,image/jpeg,image/webp" label={t("logo")} hint={t("logoHint")} />
      {hasLogo && (
        <label className="flex min-h-11 items-center gap-3 text-base">
          <input type="checkbox" name="removeLogo" className="h-5 w-5" />
          {t("removeLogo")}
        </label>
      )}
      <SubmitButton>{tc("save")}</SubmitButton>
    </ActionForm>
  );
}
