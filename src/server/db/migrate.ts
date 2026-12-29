import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Db } from "./types";

const ROOT = process.cwd();

/** Supabase migrations, in order. These are the files applied to production. */
export function migrationFiles(): string[] {
  const dir = join(ROOT, "supabase", "migrations");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => join(dir, f))
    .concat(join(ROOT, "db", "pilot", "access.sql"), join(ROOT, "db", "pilot", "school-access.sql"));
}

/**
 * Apply migrations that have not run yet. When `local` is true, the Supabase
 * stand-in (auth schema, roles) is applied first; never do that on Supabase.
 */
export async function migrate(db: Db, opts: { local: boolean; seed?: boolean }): Promise<string[]> {
  const files = [
    ...(opts.local ? [join(ROOT, "db", "local", "0000_auth_shim.sql")] : []),
    ...migrationFiles(),
  ];
  await db.execScript(`
    create schema if not exists private;
    create table if not exists private.schema_migrations (
      name text primary key, applied_at timestamptz not null default now());`);
  const done = new Set(
    (await db.asSystem((tx) => tx.query<{ name: string }>("select name from private.schema_migrations"))).map(
      (r) => r.name,
    ),
  );
  const applied: string[] = [];
  for (const file of files) {
    const name = file.split(/[\\/]/).slice(-2).join("/");
    if (done.has(name)) continue;
    // Record the migration in the same transaction as its DDL.
    const literal = name.replaceAll("'", "''");
    await db.execScript(`begin;
      ${readFileSync(file, "utf8")}
      insert into private.schema_migrations (name) values ('${literal}');
      commit;`);
    applied.push(name);
  }
  if (opts.seed && applied.length > 0 && !done.size) {
    await db.execScript(readFileSync(join(ROOT, "supabase", "seed.sql"), "utf8"));
  }
  return applied;
}
