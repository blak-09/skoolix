import "server-only";
import { createHmac } from "node:crypto";
import type { Db } from "@/server/db";
import { sessionSecret } from "@/server/secrets";

/**
 * Fixed-window rate limit stored in private.rate_limits.
 * Returns true when the action is allowed, false when the limit is reached.
 */
export async function hitRateLimit(db: Db, key: string, max: number, windowSeconds: number): Promise<boolean> {
  const rows = await db.asSystem((tx) =>
    tx.query<{ hits: number }>(
      `insert into private.rate_limits (key, window_start, hits)
       values ($1, to_timestamp(floor(extract(epoch from now()) / $2) * $2), 1)
       on conflict (key, window_start) do update set hits = private.rate_limits.hits + 1
       returning hits`,
      [key, windowSeconds],
    ),
  );
  return rows[0].hits <= max;
}

/** Emails are never stored in plain text in login logs or rate-limit keys. */
export function emailHash(email: string): string {
  return createHmac("sha256", sessionSecret()).update(email.toLowerCase()).digest("hex").slice(0, 32);
}

export type AuthOutcome = "code_sent" | "login_ok" | "login_failed" | "locked" | "logout";

export async function recordAuthEvent(
  db: Db,
  e: { email: string; outcome: AuthOutcome; userId?: string | null; ip?: string | null },
): Promise<void> {
  await db.asSystem((tx) =>
    tx.query("insert into private.auth_events (user_id, email_hash, outcome, ip) values ($1, $2, $3, $4)", [
      e.userId ?? null,
      emailHash(e.email),
      e.outcome,
      e.ip ?? null,
    ]),
  );
}

/** 5 wrong codes in 15 minutes locks login for that email (PRD FR-08). */
export async function isLocked(db: Db, email: string): Promise<boolean> {
  const [row] = await db.asSystem((tx) =>
    tx.query<{ n: number }>(
      `select count(*)::int as n from private.auth_events
       where email_hash = $1 and outcome = 'login_failed' and created_at > now() - interval '15 minutes'
         and created_at > coalesce((select max(created_at) from private.auth_events
                                    where email_hash = $1 and outcome = 'login_ok'), '-infinity')`,
      [emailHash(email)],
    ),
  );
  return row.n >= 5;
}
