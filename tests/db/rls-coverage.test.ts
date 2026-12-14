import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@/server/db/types";
import { freshDb } from "../helpers/db";

// Supabase warns that a table without RLS can be wide open. This test fails CI
// the moment anyone adds a table without RLS, without policies, or without org_id.
let db: Db;
beforeAll(async () => {
  db = await freshDb();
});
afterAll(() => db.close());

type T = { schema: string; table: string; rls: boolean; policies: number; has_org_id: boolean };

async function tables(): Promise<T[]> {
  return db.asSystem((tx) =>
    tx.query<T>(`
      select n.nspname as schema, c.relname as "table", c.relrowsecurity as rls,
             (select count(*)::int from pg_policies p where p.schemaname = n.nspname and p.tablename = c.relname) as policies,
             exists (select 1 from information_schema.columns col
                     where col.table_schema = n.nspname and col.table_name = c.relname and col.column_name = 'org_id') as has_org_id
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where c.relkind = 'r' and n.nspname in ('public', 'private')
        and c.relname <> 'schema_migrations' and c.relname <> 'dev_otp'
      order by 1, 2`),
  );
}

describe("every table is protected", () => {
  it("has RLS switched on for every table", async () => {
    const list = await tables();
    expect(list.length).toBeGreaterThanOrEqual(13);
    expect(list.filter((t) => !t.rls).map((t) => `${t.schema}.${t.table}`)).toEqual([]);
  });

  it("has at least one policy on every public table", async () => {
    const list = (await tables()).filter((t) => t.schema === "public");
    expect(list.filter((t) => t.policies === 0).map((t) => t.table)).toEqual([]);
  });

  it("has org_id on every public table except profiles (user-level, see docs/decisions.md)", async () => {
    const list = (await tables()).filter((t) => t.schema === "public" && t.table !== "profiles");
    expect(list.filter((t) => !t.has_org_id).map((t) => t.table)).toEqual([]);
  });

  it("gives app users no access at all to the private schema", async () => {
    const rows = await db.asSystem((tx) =>
      tx.query<{ ok: boolean }>(
        "select has_schema_privilege('authenticated', 'private', 'USAGE') or has_schema_privilege('anon', 'private', 'USAGE') as ok",
      ),
    );
    expect(rows[0].ok).toBe(false);
  });

  it("gives the anonymous role no access to any public table", async () => {
    const rows = await db.asSystem((tx) =>
      tx.query<{ table_name: string }>(
        `select table_name from information_schema.role_table_grants
         where grantee = 'anon' and table_schema = 'public'`,
      ),
    );
    expect(rows).toEqual([]);
  });
});
