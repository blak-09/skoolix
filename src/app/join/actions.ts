"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getViewer } from "@/lib/viewer";
import { hitRateLimit } from "@/lib/auth/rate-limit";
import { clearFlowCookie, readFlowCookie, setFlowCookie } from "@/lib/session";
import { dbErrorKey, type ActionState } from "@/lib/action-state";
import { PRIVACY_NOTICE_VERSION } from "@/lib/privacy";

const JOIN = "skx_join";
const NEXT = "skx_next";

export type JoinDetails = { code: string; admissionNo: string; relationship: string; name: string; phone: string };

const detailsSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6}$/, "errors.code_invalid"),
  admissionNo: z.string().trim().min(1, "errors.required").max(30, "errors.admission_invalid"),
  relationship: z.enum(["mother", "father", "guardian"], { message: "errors.required" }),
  name: z.string().trim().min(2, "errors.name_length").max(120, "errors.name_length"),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine((v) => v === "" || /^\+?[0-9]{10,13}$/.test(v), "errors.phone_invalid"),
});

/** Not signed in yet: remember to come back to /join after login. */
export async function startJoinLogin(): Promise<void> {
  await setFlowCookie(NEXT, "/join", 1800);
  redirect("/login");
}

/** Step 1: check the school code and the details. Nothing is saved yet. */
export async function checkJoinDetails(_: ActionState, fd: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const parsed = detailsSchema.safeParse(Object.fromEntries(["code", "admissionNo", "relationship", "name", "phone"].map((k) => [k, String(fd.get(k) ?? "")])));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors };
  }
  const db = await getDb();
  if (!(await hitRateLimit(db, `join:${viewer.userId}`, 10, 3600))) return { message: "errors.rate_limited" };
  const orgs = await db.asUser({ userId: viewer.userId, ip: viewer.ip }, (tx) =>
    tx.query<{ org_id: string }>("select org_id from public.lookup_join_code($1)", [parsed.data.code]),
  );
  if (!orgs.length) return { fieldErrors: { code: "errors.code_unknown" } };
  await setFlowCookie(JOIN, JSON.stringify(parsed.data), 1800);
  redirect("/join/consent");
}

export async function readJoinDetails(): Promise<JoinDetails | null> {
  const raw = await readFlowCookie(JOIN);
  if (!raw) return null;
  try {
    return detailsSchema.parse(JSON.parse(raw)) as JoinDetails;
  } catch {
    return null;
  }
}

/** Step 2: record consent (required notice + separate optional choices), then send the request. */
export async function acceptAndRequest(_: ActionState, fd: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const d = await readJoinDetails();
  if (!d) redirect("/join");
  if (fd.get("acceptNotice") !== "on") return { fieldErrors: { acceptNotice: "errors.must_accept" } };
  const db = await getDb();
  if (!(await hitRateLimit(db, `join:${viewer.userId}`, 10, 3600))) return { message: "errors.rate_limited" };
  try {
    await db.asUser({ userId: viewer.userId, ip: viewer.ip }, async (tx) => {
      await tx.query("select public.accept_notice_by_code($1, $2, $3, $4)", [
        d.code,
        PRIVACY_NOTICE_VERSION,
        fd.get("aiChecking") === "on",
        fd.get("whatsapp") === "on",
      ]);
      await tx.query("select public.request_parent_link($1, $2, $3, $4, $5)", [d.code, d.admissionNo, d.relationship, d.name, d.phone]);
    });
  } catch (e) {
    const key = dbErrorKey(e);
    return { message: key === "errors.no_match" ? "join.noMatch" : key };
  }
  await clearFlowCookie(JOIN);
  redirect("/join/done");
}
