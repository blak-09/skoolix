"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getViewer } from "@/lib/viewer";
import { dbErrorKey, type ActionState } from "@/lib/action-state";

const schema = z.object({
  name: z.string().trim().min(2, "errors.name_length").max(120, "errors.name_length"),
  type: z.enum(["school", "coaching"]),
  adminEmail: z.string().trim().toLowerCase().max(200).email("errors.email_invalid"),
});

export async function createOrganization(_: ActionState, fd: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  if (!viewer?.isPlatformAdmin) return { message: "errors.not_allowed" };
  const parsed = schema.safeParse({ name: fd.get("name"), type: fd.get("type"), adminEmail: fd.get("adminEmail") });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message.startsWith("errors.") ? i.message : "errors.required";
    return { fieldErrors };
  }
  try {
    const db = await getDb();
    await db.asUser({ userId: viewer.userId, ip: viewer.ip }, (tx) =>
      tx.query("select public.create_organization($1, $2, $3)", [parsed.data.name, parsed.data.type, parsed.data.adminEmail]),
    );
  } catch (e) {
    return { message: dbErrorKey(e) };
  }
  revalidatePath("/platform");
  return { ok: true, message: "platform.created" };
}
