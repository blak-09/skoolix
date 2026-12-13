"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { getViewer } from "@/lib/viewer";
import { dbErrorKey, type ActionState } from "@/lib/action-state";

export async function saveMyProfile(_: ActionState, fd: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  if (!viewer) return { message: "errors.not_allowed" };
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ");
  const phone = String(fd.get("phone") ?? "").replace(/[\s-]/g, "");
  if (name.length < 2 || name.length > 120) return { fieldErrors: { name: "errors.name_length" } };
  if (phone && !/^\+?[0-9]{10,13}$/.test(phone)) return { fieldErrors: { phone: "errors.phone_invalid" } };
  try {
    const db = await getDb();
    await db.asUser({ userId: viewer.userId, ip: viewer.ip }, (tx) =>
      tx.query("update public.profiles set full_name = $1, phone = $2 where id = $3", [name, phone || null, viewer.userId]),
    );
  } catch (e) {
    return { message: dbErrorKey(e) };
  }
  revalidatePath("/settings");
  return { ok: true, message: "common.saved" };
}
