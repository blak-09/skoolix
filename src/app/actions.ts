"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { endSession, sessionUserId, clientIp } from "@/lib/session";
import { recordAuthEvent } from "@/lib/auth/rate-limit";
import { getViewer, ORG_COOKIE } from "@/lib/viewer";
import { LOCALE_COOKIE } from "@/i18n/request";

/** Switch language (English / Hindi). Saved in a cookie and, when signed in, on the profile. */
export async function setLocale(formData: FormData): Promise<void> {
  const locale = formData.get("locale") === "hi" ? "hi" : "en";
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 365 * 24 * 3600, sameSite: "lax" });
  const userId = await sessionUserId();
  if (userId) {
    const db = await getDb();
    await db.asUser({ userId, ip: await clientIp() }, (tx) =>
      tx.query("update public.profiles set preferred_locale = $1 where id = $2", [locale, userId]),
    );
  }
  revalidatePath("/", "layout");
}

export async function logout(): Promise<void> {
  const viewer = await getViewer();
  if (viewer?.email) {
    await recordAuthEvent(await getDb(), { email: viewer.email, outcome: "logout", userId: viewer.userId, ip: viewer.ip });
  }
  await endSession();
  redirect("/");
}

/** Choose which organisation to work in (for people in more than one). */
export async function switchOrg(formData: FormData): Promise<void> {
  const viewer = await getViewer();
  const orgId = String(formData.get("orgId") ?? "");
  const to = String(formData.get("to") ?? "/home");
  if (!viewer || !viewer.memberships.some((m) => m.org_id === orgId)) redirect("/home");
  (await cookies()).set(ORG_COOKIE, orgId, { path: "/", httpOnly: true, sameSite: "lax", maxAge: 365 * 24 * 3600 });
  redirect(to.startsWith("/") && !to.startsWith("//") ? to : "/home");
}
