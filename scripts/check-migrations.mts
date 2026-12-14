// Applies every migration plus demo data to a fresh in-memory Postgres.
import { createPgliteDb } from "../src/server/db/pglite";
import { migrate } from "../src/server/db/migrate";

const db = createPgliteDb();
const t0 = Date.now();
try {
  const applied = await migrate(db, { local: true, seed: true });
  console.log("applied:", applied.join(", "), `(${Date.now() - t0} ms)`);
  const rows = await db.asSystem((tx) =>
    tx.query(`select 'audit_log' t, count(*)::int n from public.audit_log
              union all select 'students', count(*)::int from public.students`));
  console.log(rows);
} catch (e) {
  const err = e as { message: string; where?: string; detail?: string; position?: string };
  console.error("FAILED:", err.message, "|", err.where ?? "", "|", err.detail ?? "");
  process.exitCode = 1;
}
await db.close();
