import "server-only";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";

/**
 * SESSION_SECRET signs login cookies and keys the email hashes in login logs.
 * In production it must come from the environment. For the local demo only,
 * a random one is created once under .data/ (never committed).
 */
export function sessionSecret(): Uint8Array {
  const fromEnv = process.env.SESSION_SECRET;
  if (fromEnv) {
    if (fromEnv.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
    return new TextEncoder().encode(fromEnv);
  }
  if (process.env.DATABASE_URL || (process.env.NODE_ENV === "production" && process.env.SKOOLIX_DEMO !== "1")) {
    throw new Error("SESSION_SECRET is not set");
  }
  const dir = join(process.cwd(), ".data");
  const file = join(dir, "dev-session-secret");
  if (!existsSync(file)) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, randomBytes(48).toString("base64url"), { mode: 0o600 });
  }
  return new TextEncoder().encode(readFileSync(file, "utf8").trim());
}
