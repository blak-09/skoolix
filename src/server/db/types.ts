/** One open transaction. Always pass values as params, never inside the SQL text. */
export interface Tx {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
}

/** Who is asking. Every app query runs as this user, so Row Level Security applies. */
export interface RequestContext {
  userId: string | null;
  ip?: string | null;
}

export interface Db {
  /** Run as the signed-in user (role "authenticated"), or as "anon" when userId is null. RLS applies. */
  asUser<T>(ctx: RequestContext, fn: (tx: Tx) => Promise<T>): Promise<T>;
  /**
   * Run as the database owner, bypassing RLS. Only for: migrations, rate limits,
   * login-event records, verified private account operations, mail, platform administration and test login codes. Never for reading school data.
   */
  asSystem<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
  /** Run a multi-statement SQL file (migrations, seed). */
  execScript(sql: string): Promise<void>;
  close(): Promise<void>;
}

/** The statements that put a transaction into a user's identity. */
export function identityStatements(ctx: RequestContext): { sql: string; params: unknown[] }[] {
  const role = ctx.userId ? "authenticated" : "anon";
  const claims = JSON.stringify(ctx.userId ? { sub: ctx.userId, role } : { role });
  return [
    { sql: `set local role ${role}`, params: [] },
    { sql: "select set_config('request.jwt.claims', $1, true)", params: [claims] },
    { sql: "select set_config('app.client_ip', $1, true)", params: [ctx.ip ?? ""] },
  ];
}
