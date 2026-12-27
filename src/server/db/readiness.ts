import "server-only";
import type { Db } from "./types";

// Check the same connection and role used by anonymous requests. No school rows.
export async function checkLoginDatabase(db: Db): Promise<boolean> {
  return db.asUser({ userId: null }, async tx => {
    const [row] = await tx.query<{ ready: boolean }>(`
      select current_user = 'anon' and count(*) = 5
        and bool_and(c.relrowsecurity)
        and not bool_or(has_table_privilege(current_user, c.oid, 'SELECT'))
        as ready
      from pg_catalog.pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
        and c.relname in ('profiles','memberships','test_copies','reviews','class_records')
    `);
    return row?.ready === true;
  });
}

let pending: Promise<boolean> | undefined;
let readyUntil = 0;

export async function loginAvailable(open: () => Promise<Db>) {
  if (Date.now() < readyUntil) return true;
  pending ??= open().then(checkLoginDatabase).then(ok => {
    if (ok) readyUntil = Date.now() + 30_000;
    return ok;
  }).catch(() => false).finally(() => { pending = undefined; });
  return pending;
}
