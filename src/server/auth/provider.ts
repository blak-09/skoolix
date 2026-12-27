import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Db } from "@/server/db";
import { sessionSecret } from "@/server/secrets";

/**
 * One-time-code login, behind an interface so the provider can change.
 * - SupabaseOtpProvider: real email codes from Supabase Auth, called from our
 *   server only (the browser never talks to supabase.co).
 * - DevOtpProvider: local demo only; the code is shown on screen.
 */
export interface OtpProvider {
  readonly kind: "supabase" | "dev";
  send(email: string): Promise<{ devCode?: string }>;
  /** The user id on success, or null for a wrong or expired code. */
  verify(email: string, code: string): Promise<string | null>;
}

export class SupabaseOtpProvider implements OtpProvider {
  readonly kind = "supabase";
  private client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  async send(email: string) {
    const { error } = await this.client.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    if (error) throw new Error("otp_send_failed");
    return {};
  }

  async verify(email: string, code: string) {
    const { data, error } = await this.client.auth.verifyOtp({ email, token: code, type: "email" });
    if (error || !data.user) return null;
    return data.user.id;
  }
}

const hashCode = (email: string, code: string) =>
  createHmac("sha256", sessionSecret()).update(`${email}:${code}`).digest("hex");

export class DevOtpProvider implements OtpProvider {
  readonly kind = "dev";
  constructor(private db: Db) {
    if (process.env.NODE_ENV === "production" && process.env.SKOOLIX_DEMO !== "1") {
      throw new Error("DevOtpProvider must never run in production");
    }
  }

  async send(email: string) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await this.db.asSystem((tx) =>
      tx.query(
        `insert into private.dev_otp (email, code_hash, attempts, expires_at)
         values ($1, $2, 0, now() + interval '10 minutes')
         on conflict (email) do update set code_hash = excluded.code_hash, attempts = 0, expires_at = excluded.expires_at`,
        [email, hashCode(email, code)],
      ),
    );
    return { devCode: code };
  }

  async verify(email: string, code: string) {
    return this.db.asSystem(async (tx) => {
      const [row] = await tx.query<{ code_hash: string; attempts: number; expired: boolean }>(
        "select code_hash, attempts, expires_at < now() as expired from private.dev_otp where email = $1 for update",
        [email],
      );
      if (!row || row.expired || row.attempts >= 5) return null;
      const a = Buffer.from(row.code_hash, "hex");
      const b = Buffer.from(hashCode(email, code), "hex");
      if (a.length !== b.length || !timingSafeEqual(a, b)) {
        await tx.query("update private.dev_otp set attempts = attempts + 1 where email = $1", [email]);
        return null;
      }
      await tx.query("delete from private.dev_otp where email = $1", [email]);
      const [user] = await tx.query<{ id: string }>(
        `insert into auth.users (email) values ($1)
         on conflict (email) do update set email = excluded.email returning id`,
        [email],
      );
      return user.id;
    });
  }
}

export function getOtpProvider(db: Db): OtpProvider {
  if (!process.env.DATABASE_URL) return new DevOtpProvider(db);
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) throw new Error("Supabase Auth is not configured");
  return new SupabaseOtpProvider();
}
