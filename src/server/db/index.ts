import "server-only";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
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
  if (process.env.SKOOLIX_PROJECT_REF || process.env.SUPABASE_URL)
    throw new Error("Cannot fall back to local login with a partial Supabase configuration");
  if (process.env.NODE_ENV === "production" && process.env.SKOOLIX_DEMO !== "1") {
    throw new Error("DATABASE_URL is not set");
  }
  // Local demo: an in-process Postgres saved under .data/ with demo data.
  // SKOOLIX_DATA_DIR=memory gives a fresh, throw-away demo database (used by the browser tests).
  const custom = process.env.SKOOLIX_DATA_DIR;
  let db: Db;
  if (custom === "memory") {
    db = createPgliteDb();
  } else {
    const dir = custom || join(process.cwd(), ".data", "pglite");
    mkdirSync(dir, { recursive: true });
    db = createPgliteDb(dir);
  }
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
