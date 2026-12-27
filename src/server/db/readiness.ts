import "server-only";
import type { Db } from "./types";

// Check the same connection and role used by anonymous requests. No school rows.
export async function checkLoginDatabase(db: Db): Promise<boolean> {
  return db.asUser({ userId: null }, async tx => {
    const [row] = await tx.query<{ ready: boolean }>(`
      select current_user = 'anon' and count(*) = 11
        and bool_and(c.relrowsecurity)
        and not bool_or(has_table_privilege(current_user, c.oid, 'SELECT'))
        as ready
      from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      where c.relkind = 'r' and ((n.nspname = 'public'
        and c.relname in ('profiles','memberships','test_copies','reviews','class_records'))
        or (n.nspname = 'private' and c.relname in ('web_sessions','account_settings','leads','delivery','activity','platform_settings')))
    `);
    return row?.ready === true;
  });
}

let pending: Promise<boolean> | undefined;
let readyUntil = 0;

// Log only fixed categories. Driver messages can contain connection details.
export function failureCategory(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message === "Unexpected production database target" || message === "Missing Skoolix project reference") return "target";
  if (message === "Invalid database configuration" || error instanceof URIError) return "connection_format";
  if (message === "Expected matching Supabase project URLs and verified TLS") return "connection_target";
  if (message === "Incomplete server configuration") return "server_config";
  if (message === "Invalid session configuration") return "session_config";
  if (message === "Invalid Supabase endpoint") return "endpoint";
  if (message === "Production database cannot use local test settings") return "demo_config";
  const code = (error as { code?: unknown } | null)?.code;
  switch (code) {
    case "28P01": case "28000": return "credentials";
    case "XX000": return "pooler";
    case "42501": return "permissions";
    case "ENOTFOUND": case "EAI_AGAIN": return "dns";
    case "ENETUNREACH": case "ECONNREFUSED": case "ETIMEDOUT": case "CONNECT_TIMEOUT": return "network";
    case "SELF_SIGNED_CERT_IN_CHAIN": case "UNABLE_TO_VERIFY_LEAF_SIGNATURE":
    case "UNABLE_TO_GET_ISSUER_CERT_LOCALLY": case "ERR_TLS_CERT_ALTNAME_INVALID": return "tls";
    default: return "other";
  }
}

export async function loginAvailable(open: () => Promise<Db>) {
  if (Date.now() < readyUntil) return true;
  pending ??= open().then(checkLoginDatabase).then(ok => {
    if (ok) readyUntil = Date.now() + 30_000;
    else console.warn("skoolix_readiness:schema");
    return ok;
  }).catch((error: unknown) => {
    console.warn("skoolix_readiness:" + failureCategory(error));
    return false;
  }).finally(() => { pending = undefined; });
  return pending;
}
