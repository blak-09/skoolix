"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { getViewer } from "@/lib/viewer";
import { dbErrorKey, type ActionState } from "@/lib/action-state";

/**
 * Approve or reject a parent's request. The database function itself checks
 * that the caller is the organisation's admin or the child's class teacher.
 */
export async function decideParentLink(_: ActionState, fd: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  if (!viewer) return { message: "errors.not_allowed" };
  const linkId = String(fd.get("linkId") ?? "");
  const decision = String(fd.get("decision") ?? "");
  const preset = String(fd.get("reasonPreset") ?? "");
  const reason = (String(fd.get("reason") ?? "").trim() || preset).slice(0, 300);
  if (!/^[0-9a-f-]{36}$/.test(linkId) || !["approved", "rejected", "revoked"].includes(decision)) {
    return { message: "errors.generic" };
  }
  if (decision === "rejected" && !reason) return { fieldErrors: { reason: "errors.reason_required" } };
  try {
    const db = await getDb();
    await db.asUser({ userId: viewer.userId, ip: viewer.ip }, (tx) =>
      tx.query("select public.decide_parent_link($1, $2, $3)", [linkId, decision, reason || null]),
    );
  } catch (e) {
    return { message: dbErrorKey(e) };
  }
  revalidatePath("/admin/parent-requests");
  revalidatePath("/teacher");
  return { ok: true, message: decision === "approved" ? "links.approvedMsg" : decision === "rejected" ? "links.rejectedMsg" : "links.revokedMsg" };
}
