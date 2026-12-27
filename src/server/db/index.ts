import "server-only";
import { localOtpHarness } from "../backend-mode";
import { createPgliteDb } from "./pglite";
import { createPostgresDb } from "./postgres";
import { assertTarget } from "./target";
import { migrate } from "./migrate";
import type { Db } from "./types";

export type { Db, Tx, RequestContext } from "./types";

const g = globalThis as unknown as { __skoolixDb?: Promise<Db> };

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    assertTarget(process.env);
    return createPostgresDb(url);
  }
  if (!localOtpHarness()) throw new Error("Database is not configured");
  const db = createPgliteDb();
  await migrate(db, { local: true, seed: true });
  return db;
}

/** The one shared database handle for this server process. */
export function getDb(): Promise<Db> {
  // If opening fails, forget the failed attempt so the next request can try again.
  g.__skoolixDb ??= open().catch((e) => {
    g.__skoolixDb = undefined;
    throw e;
  });
  return g.__skoolixDb;
}

export function isLocalDemo(): boolean {
  return !process.env.DATABASE_URL;
}
