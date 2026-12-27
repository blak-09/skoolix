/**
 * Apply our migrations to the real database (Supabase) named by DATABASE_URL.
 * Run: npm run db:migrate   (with DATABASE_URL in .env). It never loads demo data.
 */
import { createPostgresDb } from "../src/server/db/postgres";
import { assertTarget } from "../src/server/db/target";
import { migrate } from "../src/server/db/migrate";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Put it in .env first.");
  process.exit(1);
}
assertTarget(process.env, true);
if (process.argv[2] !== "--target=" + process.env.SKOOLIX_PROJECT_REF) {
  throw new Error("Explicit --target=<approved project reference> required");
}
const db = createPostgresDb(url);
try {
  // Historical migrations include schema-wide grants. Never bootstrap an unrelated database.
  const [state] = await db.asSystem(tx => tx.query<{tracked:boolean; occupied:boolean}>(
    "select to_regclass('private.schema_migrations') is not null as tracked, exists(select 1 from pg_tables where schemaname='public') as occupied"));
  if (state.occupied && !state.tracked) throw new Error("Existing public schema");
  if (state.tracked) {
    const known = await db.asSystem(tx => tx.query("select 1 from private.schema_migrations where name='migrations/0001_core.sql'"));
    if (!known.length) throw new Error("Unknown migration history");
  }
  const applied = await migrate(db, { local: false, seed: false });
  console.log("Migrations applied:", applied);
} catch {
  console.error("Migration stopped. Check approved project, empty schema, migration history and TLS.");
  process.exitCode = 1;
} finally {
  await db.close();
}
