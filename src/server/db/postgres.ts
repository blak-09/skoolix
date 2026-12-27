import postgres from "postgres";
import { supabaseTls } from "./supabase-tls";
import { identityStatements, type Db, type Tx } from "./types";

/**
 * Supabase Postgres, reached from our server only (never from the browser).
 * The connection string is the Supabase pooler URL, kept in .env as DATABASE_URL.
 */
export function createPostgresDb(url: string): Db {
  const sql = postgres(url, { ssl: supabaseTls, onnotice: () => {}, prepare: false, max: 5, idle_timeout: 20 });

  const wrap = (tx: postgres.TransactionSql): Tx => ({
    async query<T>(text: string, params: unknown[] = []) {
      return (await tx.unsafe(text, params as never[])) as unknown as T[];
    },
  });

  return {
    async asUser(ctx, fn) {
      return sql.begin(async (tx) => {
        for (const s of identityStatements(ctx)) await tx.unsafe(s.sql, s.params as never[]);
        return fn(wrap(tx));
      }) as never;
    },
    async asSystem(fn) {
      return sql.begin(async (tx) => fn(wrap(tx))) as never;
    },
    async execScript(text) {
      await sql.unsafe(text);
    },
    async close() {
      await sql.end();
    },
  };
}
