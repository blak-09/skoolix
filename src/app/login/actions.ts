"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getOtpProvider } from "@/lib/auth/provider";
import { emailHash, hitRateLimit, isLocked, recordAuthEvent } from "@/lib/auth/rate-limit";
import { clearFlowCookie, clientIp, readFlowCookie, setFlowCookie, startSession } from "@/lib/session";
import type { ActionState } from "@/lib/action-state";

const LOGIN_EMAIL = "skx_login_email";
const DEV_CODE = "skx_dev_code";
const NEXT_PATH = "skx_next";

const emailSchema = z.string().trim().toLowerCase().max(200).email();

/** Step 1: send a one-time code to the email. */
export async function sendCode(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { fieldErrors: { email: "errors.email_invalid" } };
  const email = parsed.data;
  const ip = await clientIp();
  const db = await getDb();

  if (!(await hitRateLimit(db, `otp:ip:${ip ?? "unknown"}`, 30, 3600))) return { message: "errors.rate_limited" };
  if (!(await hitRateLimit(db, `otp:email:${emailHash(email)}`, 5, 900))) return { message: "errors.rate_limited" };
  if (await isLocked(db, email)) return { message: "errors.locked" };

  try {
    const { devCode } = await getOtpProvider(db).send(email);
    if (devCode) await setFlowCookie(DEV_CODE, devCode);
  } catch {
    return { message: "errors.code_not_sent" };
  }
  await setFlowCookie(LOGIN_EMAIL, email);
  await recordAuthEvent(db, { email, outcome: "code_sent", ip });
  redirect("/login/verify");
}

/** Step 2: check the code. 5 wrong codes lock this email for 15 minutes. */
export async function verifyCode(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = await readFlowCookie(LOGIN_EMAIL);
  if (!email) redirect("/login");
  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return { fieldErrors: { code: "errors.code_format" } };

  const ip = await clientIp();
  const db = await getDb();
  if (await isLocked(db, email)) {
    await recordAuthEvent(db, { email, outcome: "locked", ip });
    return { message: "errors.locked" };
  }

  const userId = await getOtpProvider(db).verify(email, code);
  if (!userId) {
    await recordAuthEvent(db, { email, outcome: "login_failed", ip });
    return { message: (await isLocked(db, email)) ? "errors.locked" : "errors.wrong_code" };
  }

  await recordAuthEvent(db, { email, outcome: "login_ok", userId, ip });
  await db.asUser({ userId, ip }, async (tx) => {
    await tx.query("select public.ensure_my_profile()");
    await tx.query("select public.claim_invitations()");
  });
  await startSession(userId);
  await clearFlowCookie(LOGIN_EMAIL);
  await clearFlowCookie(DEV_CODE);

  const next = await readFlowCookie(NEXT_PATH);
  await clearFlowCookie(NEXT_PATH);
  redirect(next && next.startsWith("/") && !next.startsWith("//") ? next : "/home");
}

export async function readDevCode(): Promise<string | null> {
  return readFlowCookie(DEV_CODE);
}

export async function readLoginEmail(): Promise<string | null> {
  return readFlowCookie(LOGIN_EMAIL);
}
