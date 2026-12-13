"use client";

import { useActionState, useId, useState } from "react";
import { useTranslations } from "next-intl";
import { decideParentLink } from "@/app/parent-links-actions";
import { buttonClass } from "@/components/ui/form";

/** Approve, or open a small reject panel that needs a reason (PRD A6, FR-07). Confirm before acting (PRD 5). */
export function DecisionForm({ linkId, mode }: { linkId: string; mode: "pending" | "approved" }) {
  const t = useTranslations();
  const id = useId();
  const [state, action, pending] = useActionState(decideParentLink, {});
  const [rejecting, setRejecting] = useState(false);

  if (state.ok) {
    return (
      <p role="status" className="mt-3 rounded-lg bg-success-bg px-3 py-2 text-base text-success">
        {t(state.message as never)}
      </p>
    );
  }

  return (
    <form action={action} className="mt-3 space-y-3">
      <input type="hidden" name="linkId" value={linkId} />
      {state.message && (
        <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-base text-danger">
          {t(state.message as never)}
        </p>
      )}
      {mode === "approved" ? (
        <button
          type="submit"
          name="decision"
          value="revoked"
          disabled={pending}
          className={buttonClass("secondary")}
          onClick={(e) => {
            if (!confirm(t("links.confirmRevoke"))) e.preventDefault();
          }}
        >
          {t("links.revoke")}
        </button>
      ) : !rejecting ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            name="decision"
            value="approved"
            disabled={pending}
            className={buttonClass("primary")}
            onClick={(e) => {
              if (!confirm(t("links.confirmApprove"))) e.preventDefault();
            }}
          >
            {t("links.approve")}
          </button>
          <button type="button" className={buttonClass("secondary")} onClick={() => setRejecting(true)}>
            {t("links.reject")}
          </button>
        </div>
      ) : (
        <fieldset className="space-y-3 rounded-lg border border-line p-3">
          <legend className="px-1 text-base font-medium">{t("links.rejectWhy")}</legend>
          <div className="space-y-1">
            <label htmlFor={`${id}-preset`} className="block text-base">
              {t("links.commonReasons")}
            </label>
            <select id={`${id}-preset`} name="reasonPreset" className="block min-h-11 w-full rounded-lg border border-line bg-paper px-3 text-base">
              <option value="">{t("common.choose")}</option>
              <option value={t("links.reasons.wrongChild")}>{t("links.reasons.wrongChild")}</option>
              <option value={t("links.reasons.notGuardian")}>{t("links.reasons.notGuardian")}</option>
              <option value={t("links.reasons.contactSchool")}>{t("links.reasons.contactSchool")}</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor={`${id}-reason`} className="block text-base">
              {t("links.reasonText")}
            </label>
            <textarea
              id={`${id}-reason`}
              name="reason"
              rows={2}
              maxLength={300}
              aria-describedby={state.fieldErrors?.reason ? `${id}-err` : undefined}
              className="block w-full rounded-lg border border-line bg-paper px-3 py-2 text-base"
            />
            {state.fieldErrors?.reason && (
              <p id={`${id}-err`} className="text-sm font-medium text-danger">
                {t(state.fieldErrors.reason as never)}
              </p>
            )}
            <p className="text-sm text-muted">{t("links.reasonShown")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" name="decision" value="rejected" disabled={pending} className={buttonClass("danger")}>
              {t("links.confirmReject")}
            </button>
            <button type="button" className={buttonClass("ghost")} onClick={() => setRejecting(false)}>
              {t("common.cancel")}
            </button>
          </div>
        </fieldset>
      )}
    </form>
  );
}
