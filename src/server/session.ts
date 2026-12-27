import "server-only";
import { cookies, headers } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { getDb } from "./db";
import { localOtpHarness } from "./backend-mode";

const COOKIE = "skx_session";
const secure = () => !!process.env.VERCEL || process.env.SKOOLIX_ORIGIN?.startsWith("https:") || (process.env.NODE_ENV === "production" && !localOtpHarness());
const digest = (token:string) => createHash("sha256").update(token).digest("hex");

export async function startSession(userId:string, remember=false, sid?:string) {
  if (!localOtpHarness() && !sid) throw new Error("Missing provider session");
  const age = remember ? 14*86400 : 8*3600;
  const token = randomBytes(32).toString("base64url");
  await endSession();
  await (await getDb()).asSystem(tx => tx.query(
    "insert into private.web_sessions(digest,user_id,provider_session,expires_at) values ($1,$2,$3,now()+$4::int*interval '1 second')",
    [digest(token),userId,sid ?? null,age]));
  (await cookies()).set(COOKIE,token,{httpOnly:true,secure:secure(),sameSite:"lax",path:"/",...(remember?{maxAge:age}:{})});
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  store.delete(COOKIE);
  store.delete("skx_org");
  if(token) await (await getDb()).asSystem(tx => tx.query("delete from private.web_sessions where digest=$1",[digest(token)]));
}

export async function sessionUserId(): Promise<string|null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if(!token || !/^[a-zA-Z0-9_-]{43}$/.test(token)) return null;
  const provider = localOtpHarness() ? "" : " join auth.sessions p on p.id=s.provider_session and p.user_id=s.user_id and (p.not_after is null or p.not_after>now()) ";
  const [row] = await (await getDb()).asSystem(tx => tx.query<{user_id:string}>(
    "select s.user_id from private.web_sessions s join auth.users u on u.id=s.user_id " + provider +
    " left join private.account_settings a on a.user_id=s.user_id where s.digest=$1 and s.expires_at>now() and not coalesce(a.disabled,false) and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now())",[digest(token)]));
  return row?.user_id ?? null;
}

/** Short-lived helper cookies (login email, join details). httpOnly, never in the URL. */
export async function setFlowCookie(name: string, value: string, maxAgeSeconds = 600): Promise<void> {
  (await cookies()).set(name, value, {
    httpOnly: true,
    secure: secure(),
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export async function readFlowCookie(name: string): Promise<string | null> {
  return (await cookies()).get(name)?.value ?? null;
}

export async function clearFlowCookie(name: string): Promise<void> {
  (await cookies()).delete(name);
}

/** Client IP for audit and rate limits (first hop set by our host or proxy). */
export async function clientIp(): Promise<string | null> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip") || null;
}
