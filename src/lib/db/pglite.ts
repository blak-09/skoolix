import { PGlite } from "@electric-sql/pglite";
import { identityStatements, type Db, type Tx } from "./types";

/**
 * In-process Postgres (PGlite). Used for tests and for the local demo when no
 * DATABASE_URL is set. It is real Postgres, so RLS behaves exactly as in Supabase.
 */
export function createPgliteDb(dataDir?: string): Db {
  const pg = new PGlite(dataDir);

  const wrap = (tx: { query: PGlite["query"] }): Tx => ({
    async query<T>(sql: string, params: unknown[] = []) {
      const res = await tx.query<T>(sql, params as never[]);
      return res.rows;
    },
  });

  return {
    async asUser(ctx, fn) {
      return pg.transaction(async (tx) => {
        for (const s of identityStatements(ctx)) await tx.query(s.sql, s.params as never[]);
        return fn(wrap(tx));
      });
    },
    async asSystem(fn) {
      return pg.transaction(async (tx) => fn(wrap(tx)));
    },
    async execScript(sql) {
      await pg.exec(sql);
    },
    async close() {
      await pg.close();
    },
  };
}
