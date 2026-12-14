/**
 * Apply our migrations to the real database (Supabase) named by DATABASE_URL.
 * Run: npm run db:migrate   (with DATABASE_URL in .env). It never loads demo data.
 */
import { createPostgresDb } from "../src/server/db/postgres";
import { migrate } from "../src/server/db/migrate";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Put it in .env first.");
  process.exit(1);
}
const db = createPostgresDb(url);
try {
  const applied = await migrate(db, { local: false, seed: false });
  console.log("Migrations applied:", applied);
} finally {
  await db.close();
}
