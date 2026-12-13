import { getDb } from "@/lib/db";
import { getViewer } from "@/lib/viewer";

/**
 * School logo, served through our own domain after a permission check
 * (only members of that organisation get it; RLS decides).
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/logo/[orgId]">) {
  const { orgId } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(orgId)) return new Response(null, { status: 404 });
  const viewer = await getViewer();
  if (!viewer) return new Response(null, { status: 401 });
  const db = await getDb();
  const [row] = await db.asUser({ userId: viewer.userId, ip: viewer.ip }, (tx) =>
    tx.query<{ logo: Uint8Array | null; logo_mime: string | null }>(
      "select logo, logo_mime from public.organizations where id = $1",
      [orgId],
    ),
  );
  if (!row?.logo || !row.logo_mime) return new Response(null, { status: 404 });
  return new Response(Buffer.from(row.logo), {
    headers: {
      "Content-Type": row.logo_mime,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
