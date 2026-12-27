import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { freshDb } from "../helpers/db";
import type { Db } from "@/server/db/types";
import { DevOtpProvider, getOtpProvider } from "@/server/auth/provider";
import { hitRateLimit, isLocked, recordAuthEvent } from "@/server/auth/rate-limit";

let db: Db;
let otp: DevOtpProvider;
const inbox = (id: string) => id + "@example.invalid";

beforeAll(async () => {
  vi.stubEnv("SESSION_SECRET", "local-fixture-only-".repeat(3));
  vi.stubEnv("DATABASE_URL", "");
  db = await freshDb();
  otp = new DevOtpProvider(db);
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await db?.close();
});

it("accepts a local code once, only for the requesting email", async () => {
  const email = inbox("single-use");
  const { devCode } = await otp.send(email);
  expect(await otp.verify(inbox("other"), devCode)).toBeNull();
  expect(Boolean(await otp.verify(email, devCode))).toBe(true);
  expect(await otp.verify(email, devCode)).toBeNull();
});

it("rejects an expired code", async () => {
  const email = inbox("expired");
  const { devCode } = await otp.send(email);
  await db.asSystem(tx => tx.query("update private.dev_otp set expires_at = now() - interval '1 minute' where email=$1", [email]));
  expect(await otp.verify(email, devCode)).toBeNull();
});

it("locks only the affected address after five wrong attempts", async () => {
  const email = inbox("locked");
  const { devCode } = await otp.send(email);
  const wrong = String((Number(devCode) + 1) % 1000000).padStart(6, "0");
  for (let i = 0; i < 5; i++) {
    expect(await isLocked(db, email)).toBe(false);
    expect(await otp.verify(email, wrong)).toBeNull();
    await recordAuthEvent(db, { email, outcome: "login_failed" });
  }
  expect(await isLocked(db, email)).toBe(true);
  expect(await isLocked(db, inbox("other"))).toBe(false);
  expect(await otp.verify(email, devCode)).toBeNull();
});

it("caps repeated send requests within one window", async () => {
  await db.asSystem(async tx => {
    const scoped = { ...db, asSystem: async <T>(run: (t: typeof tx) => Promise<T>) => run(tx) };
    for (let i = 0; i < 6; i++)
      expect(await hitRateLimit(scoped, "otp:email:fixture", 5, 900)).toBe(i < 5);
  });
});

it("does not use the local provider when hosted Auth is incomplete", () => {
  vi.stubEnv("DATABASE_URL", "postgres://example.invalid");
  vi.stubEnv("SUPABASE_URL", "");
  expect(() => getOtpProvider(db)).toThrow("Supabase Auth is not configured");
});
