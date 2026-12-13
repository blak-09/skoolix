"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { useFormState } from "@/components/ui/form";

/** One email per line: invite one teacher or the whole staff room at once. */
export function InviteField() {
  const id = useId();
  const t = useTranslations();
  const state = useFormState();
  const error = state.fieldErrors?.emails;
  const added = (state.data as { added?: number } | undefined)?.added;
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-base font-medium">
        {t("teachers.emails")}
      </label>
      <textarea
        id={id}
        name="emails"
        rows={4}
        aria-describedby={`${id}-hint${error ? ` ${id}-err` : ""}`}
        aria-invalid={error ? true : undefined}
        className="block w-full rounded-lg border border-line bg-paper px-3 py-2 text-base"
        placeholder="meena@school.in&#10;ravi@school.in"
      />
      <p id={`${id}-hint`} className="text-sm text-muted">
        {t("teachers.emailsHint")}
      </p>
      {error && (
        <p id={`${id}-err`} className="text-sm font-medium text-danger">
          {t(error as never)}
        </p>
      )}
      {typeof added === "number" && <p className="text-sm text-success">{t("teachers.addedCount", { n: added })}</p>}
    </div>
  );
}
