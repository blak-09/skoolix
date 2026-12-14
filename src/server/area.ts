import "server-only";
import { redirect } from "next/navigation";
import { getDb } from "@/server/db";
import type { Tx } from "@/server/db/types";
import { activeMembership, getViewer, type Membership, type Role, type Viewer } from "@/server/viewer";

export type AreaContext = { viewer: Viewer; org: Membership };

/**
 * For pages and actions inside /admin, /teacher, /parent.
 * Not signed in -> login page. Signed in without that role -> null (the layout
 * shows "no access"). The organisation always comes from the viewer's own
 * memberships, never from the form or the URL.
 */
export async function requireArea(role: Role): Promise<AreaContext | null> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const org = await activeMembership(viewer, role);
  return org ? { viewer, org } : null;
}

/** Run as the signed-in user inside the area's organisation. Throws when not allowed. */
export async function inArea<T>(role: Role, fn: (tx: Tx, ctx: AreaContext) => Promise<T>): Promise<T> {
  const ctx = await requireArea(role);
  if (!ctx) throw new Error("not_allowed");
  const db = await getDb();
  return db.asUser({ userId: ctx.viewer.userId, ip: ctx.viewer.ip }, (tx) => fn(tx, ctx));
}

export async function currentYearId(tx: Tx, orgId: string): Promise<string | null> {
  const [y] = await tx.query<{ id: string }>(
    "select id from public.academic_years where org_id = $1 and is_current limit 1",
    [orgId],
  );
  return y?.id ?? null;
}
