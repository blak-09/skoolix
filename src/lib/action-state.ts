/** What every form's server action returns. Messages are translation keys. */
export type ActionState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Free-form data a form may need back (for example a CSV preview). */
  data?: unknown;
};

export const idle: ActionState = {};

/** Map a database error to a translation key. Never shows internals to users. */
export function dbErrorKey(e: unknown): string {
  const err = e as { message?: string; code?: string };
  const msg = err?.message ?? "";
  for (const key of [
    "no_match",
    "consent_required",
    "not_allowed",
    "reason_required",
    "not_pending",
    "last_admin",
    "not_staff_of_org",
    "too_many_links",
    "enrollment_year_mismatch",
  ]) {
    if (msg.includes(key)) return `errors.${key}`;
  }
  if (err?.code === "23505" || msg.includes("duplicate key")) return "errors.duplicate";
  if (msg.includes("row-level security") || msg.includes("permission denied")) return "errors.not_allowed";
  // Log the error code only: never names, marks or other personal data.
  console.error("[db]", err?.code ?? "unknown");
  return "errors.generic";
}
