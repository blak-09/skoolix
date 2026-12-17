import { getDb } from "@/server/db";
import { getFileStore } from "@/server/files";
import { UUID } from "@/server/checking/http";
import { getViewer } from "@/server/viewer";

/**
 * GET: one page photo, through our own domain (rule 6). RLS decides first: a parent gets
 * their own child's homework pages and published test pages only. Never cached by anyone.
 */
export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await getViewer();
  if (!viewer || !UUID.test(id)) return new Response(null, { status: 404 });
  const db = await getDb();
  const [f] = await db.asUser({ userId: viewer.userId, ip: viewer.ip }, (tx) =>
    tx.query<{ storage_path: string; mime: string }>("select storage_path, mime from public.copy_files where id = $1", [id]),
  );
  // Not allowed and not there look the same.
  if (!f) return new Response(null, { status: 404 });
  const data = await getFileStore().get(f.storage_path);
  return new Response(new Uint8Array(data), {
    headers: { "content-type": f.mime, "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-disposition": "inline" },
  });
}
