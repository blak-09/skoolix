import { createPgliteDb } from "@/server/db/pglite";
import { migrate } from "@/server/db/migrate";
import type { Db, Tx } from "@/server/db/types";

/** IDs from supabase/seed.sql. Organisation A is a school, B a coaching centre. */
export const ID = {
  orgA: "a0000000-0000-4000-8000-000000000001",
  orgB: "b0000000-0000-4000-8000-000000000001",
  yearA: "a0000000-0000-4000-8000-0000000000e1",
  group8B: "a0000000-0000-4000-8000-0000000000c1",
  group7A: "a0000000-0000-4000-8000-0000000000c2",
  groupB: "b0000000-0000-4000-8000-0000000000c1",
  mathsA: "a0000000-0000-4000-8000-0000000000d1",
  scienceA: "a0000000-0000-4000-8000-0000000000d2",
  aarav: "a0000000-0000-4000-8000-0000000000a1", // 8 B
  diya: "a0000000-0000-4000-8000-0000000000a2", // 8 B
  kabir: "a0000000-0000-4000-8000-0000000000a3", // 7 A
  rohanB: "b0000000-0000-4000-8000-0000000000a1",
  founder: "00000000-0000-4000-8000-00000000f001",
  adminA: "00000000-0000-4000-8000-00000000a001",
  meenaA: "00000000-0000-4000-8000-00000000a002", // class teacher 8 B, Maths 8 B
  raviA: "00000000-0000-4000-8000-00000000a003", // Science 7 A only
  ashaA: "00000000-0000-4000-8000-00000000a101", // approved mother of Aarav
  vikramA: "00000000-0000-4000-8000-00000000a102", // pending father of Aarav
  adminB: "00000000-0000-4000-8000-00000000b001",
  teacherB: "00000000-0000-4000-8000-00000000b002",
  parentB: "00000000-0000-4000-8000-00000000b101",
} as const;

export async function freshDb(): Promise<Db> {
  const db = createPgliteDb();
  await migrate(db, { local: true, seed: true });
  return db;
}

export function as<T>(db: Db, userId: string | null, fn: (tx: Tx) => Promise<T>, ip = "203.0.113.7") {
  return db.asUser({ userId, ip }, fn);
}

/** Make a brand-new login (as Supabase Auth would) and its profile. */
export async function newUser(db: Db, email: string): Promise<string> {
  const [u] = await db.asSystem((tx) =>
    tx.query<{ id: string }>("insert into auth.users (email) values ($1) returning id", [email]),
  );
  await as(db, u.id, (tx) => tx.query("select public.ensure_my_profile()"));
  return u.id;
}

/** Postgres error message of a failing call, or null when it succeeded. */
export async function errorOf(p: Promise<unknown>): Promise<string | null> {
  try {
    await p;
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}
