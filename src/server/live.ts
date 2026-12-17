import "server-only";
import { redirect } from "next/navigation";
import { getDb } from "@/server/db";
import type { Tx } from "@/server/db/types";
import { activeMembership, getViewer, type Membership, type Role, type Viewer } from "@/server/viewer";

/**
 * For the real screens under /live. Not signed in → the real login. Signed in without the
 * role → null (the page says "no access"). The organisation comes from the viewer's own
 * memberships, never from the URL.
 */
export async function liveArea(role: Role): Promise<{ viewer: Viewer; org: Membership } | null> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const org = await activeMembership(viewer, role);
  return org ? { viewer, org } : null;
}

export async function asViewer<T>(viewer: Viewer, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const db = await getDb();
  return db.asUser({ userId: viewer.userId, ip: viewer.ip }, fn);
}
