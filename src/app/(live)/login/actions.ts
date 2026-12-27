"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/server/db";
import { getOtpProvider } from "@/server/auth/provider";
import { emailHash, hitRateLimit, isLocked, recordAuthEvent } from "@/server/auth/rate-limit";
import { sessionUserId, clearFlowCookie, clientIp, endSession, readFlowCookie, setFlowCookie, startSession } from "@/server/session";
import type { ActionState } from "@/server/action-state";
import { localOtpHarness } from "@/server/backend-mode";

const LOGIN_EMAIL = "skx_login_email";
const DEV_CODE = "skx_dev_code";
const emailSchema = z.string().trim().toLowerCase().max(200).email();

/** Step 1: send a one-time code to the email. Limits: per address and per email. */
export async function sendCode(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!localOtpHarness()) redirect("/login");
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { fieldErrors: { email: "emailInvalid" } };
  const email = parsed.data;
  const ip = await clientIp();
  const db = await getDb();
  if (!(await hitRateLimit(db, `otp:ip:${ip ?? "unknown"}`, 30, 3600))) return { message: "rateLimited" };
  if (!(await hitRateLimit(db, `otp:email:${emailHash(email)}`, 5, 900))) return { message: "rateLimited" };
  if (await isLocked(db, email)) return { message: "locked" };
  try {
    const { devCode } = await getOtpProvider(db).send(email);
    if (devCode) await setFlowCookie(DEV_CODE, devCode);
    else await clearFlowCookie(DEV_CODE);
  } catch {
    return { message: "codeNotSent" };
  }
  await setFlowCookie(LOGIN_EMAIL, email);
  await recordAuthEvent(db, { email, outcome: "code_sent", ip });
  redirect("/login/verify");
}

/** Step 2: check the code. 5 wrong codes lock this email for 15 minutes. */
export async function verifyCode(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!localOtpHarness()) redirect("/login");
  const email = await readFlowCookie(LOGIN_EMAIL);
  if (!email) redirect("/login");
  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6,10}$/.test(code)) return { fieldErrors: { code: "codeFormat" } };
  const ip = await clientIp();
  const db = await getDb();
  if (await isLocked(db, email)) {
    await recordAuthEvent(db, { email, outcome: "locked", ip });
    return { message: "locked" };
  }
  let userId: string | null;
  try {
    userId = await getOtpProvider(db).verify(email, code);
  } catch {
    return { message: "generic" };
  }
  if (!userId) {
    await recordAuthEvent(db, { email, outcome: "login_failed", ip });
    return { message: (await isLocked(db, email)) ? "locked" : "wrongCode" };
  }
  await recordAuthEvent(db, { email, outcome: "login_ok", userId, ip });
  await db.asUser({ userId, ip }, async (tx) => {
    await tx.query("select public.ensure_my_profile()");
    await tx.query("select public.claim_invitations()");
  });
  await startSession(userId);
  await clearFlowCookie(LOGIN_EMAIL);
  await clearFlowCookie(DEV_CODE);
  redirect("/live");
}

export async function signOut(): Promise<void> {
  const id = await sessionUserId();
  if(id) await recordAuthEvent(await getDb(), { userId:id,email:"-",outcome:"logout",ip:await clientIp() }).catch(()=>{});
  await endSession();
  redirect("/login");
}
