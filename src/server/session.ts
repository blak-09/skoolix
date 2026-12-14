import "server-only";
import { cookies, headers } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { sessionSecret } from "./secrets";

const COOKIE = "skx_session";
const MAX_AGE_SECONDS = 14 * 24 * 60 * 60; // 14 days

const secure = () => process.env.NODE_ENV === "production" && process.env.SKOOLIX_INSECURE_COOKIES !== "1";

/** Signed, httpOnly login cookie. JavaScript in the page cannot read it. */
export async function startSession(userId: string): Promise<void> {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(sessionSecret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: secure(),
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE);
  store.delete("skx_org");
}

/** The signed-in user's id, or null. */
export async function sessionUserId(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, sessionSecret(), { algorithms: ["HS256"] });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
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
