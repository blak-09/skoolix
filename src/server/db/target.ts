// Parse locally. Never print URLs, credentials or parser exceptions.
export function assertTarget(env: Record<string,string|undefined>, migration = false) {
  const ref = env.SKOOLIX_PROJECT_REF;
  if (env.VERCEL_ENV === "production" && ref !== "lztfwdbielybwuzydvwv")
    throw new Error("Unexpected production database target");
  if (!ref || !/^[a-z0-9]{20}$/.test(ref)) throw new Error("Missing Skoolix project reference");
  let db: URL;
  try { db = new URL(env.DATABASE_URL ?? ""); } catch { throw new Error("Invalid database configuration"); }
  const direct = db.hostname === "db." + ref + ".supabase.co";
  const pool = /^[a-z0-9-]+\.pooler\.supabase\.com$/.test(db.hostname) && db.username.endsWith("." + ref);
  if ((!direct && !pool) || !["postgresql:", "postgres:"].includes(db.protocol) ||
      !db.password || db.pathname !== "/postgres" || db.hash ||
      !["", "5432", ...(migration ? [] : ["6543"])].includes(db.port) ||
      [...db.searchParams].some(([k,v]) => k !== "sslmode" || v !== "verify-full")) {
    throw new Error("Expected matching Supabase project URLs and verified TLS");
  }
  if (env.SUPABASE_URL?.replace(/\/$/,"") !== "https://" + ref + ".supabase.co")
    throw new Error("Invalid Supabase endpoint");
  if (env.SKOOLIX_DEMO === "1" || env.SKOOLIX_INSECURE_COOKIES === "1" || env.SKOOLIX_SYNTHETIC_AI === "1")
    throw new Error("Production database cannot use local test settings");
  if (!migration && (env.SESSION_SECRET?.length ?? 0)<32)
    throw new Error("Invalid session configuration");
  if (!migration && (!env.SUPABASE_ANON_KEY || !env.SUPABASE_SERVICE_ROLE_KEY ||
      env.SUPABASE_ANON_KEY.startsWith("sb_secret_") || env.SUPABASE_SERVICE_ROLE_KEY.startsWith("sb_publishable_") ||
      env.SUPABASE_ANON_KEY === env.SUPABASE_SERVICE_ROLE_KEY))
    throw new Error("Incomplete server configuration");
}
