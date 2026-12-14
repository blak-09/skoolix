import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { getDb, type Tx } from "@/server/db";
import { clientIp, sessionUserId } from "@/server/session";

export type Role = "admin" | "teacher" | "parent";

export type Membership = {
  org_id: string;
  role: Role;
  org_name: string;
  org_type: "school" | "coaching";
  primary_color: string;
  has_logo: boolean;
};

export type Viewer = {
  userId: string;
  ip: string | null;
  email: string | null;
  fullName: string | null;
  phone: string | null;
  isPlatformAdmin: boolean;
  memberships: Membership[];
};

/** The signed-in person and their roles, loaded once per request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const userId = await sessionUserId();
  if (!userId) return null;
  const ip = await clientIp();
  const db = await getDb();
  return db.asUser({ userId, ip }, async (tx) => {
    const [p] = await tx.query<{ email: string; full_name: string; phone: string; is_platform_admin: boolean }>(
      "select email, full_name, phone, is_platform_admin from public.profiles where id = $1",
      [userId],
    );
    if (!p) return null;
    const memberships = await tx.query<Membership>(
      `select m.org_id, m.role, o.name as org_name, o.type as org_type, o.primary_color,
              (o.logo is not null) as has_logo
       from public.memberships m join public.organizations o on o.id = m.org_id
       where m.user_id = $1 and m.status = 'active'
       order by o.name, m.role`,
      [userId],
    );
    return {
      userId,
      ip,
      email: p.email,
      fullName: p.full_name,
      phone: p.phone,
      isPlatformAdmin: p.is_platform_admin,
      memberships,
    };
  });
});

/** Run queries as the signed-in user. RLS decides what they can see. */
export async function withViewer<T>(fn: (tx: Tx, viewer: Viewer) => Promise<T>): Promise<T> {
  const viewer = await getViewer();
  if (!viewer) throw new Error("not_authenticated");
  const db = await getDb();
  return db.asUser({ userId: viewer.userId, ip: viewer.ip }, (tx) => fn(tx, viewer));
}

export const ORG_COOKIE = "skx_org";

/** The organisation the viewer is working in for a given role area, or null if they lack the role. */
export async function activeMembership(viewer: Viewer, role: Role): Promise<Membership | null> {
  const wanted = (await cookies()).get(ORG_COOKIE)?.value;
  const withRole = viewer.memberships.filter((m) => m.role === role);
  return withRole.find((m) => m.org_id === wanted) ?? withRole[0] ?? null;
}

export function homePathFor(viewer: Viewer): string {
  const roles = new Set(viewer.memberships.map((m) => m.role));
  if (roles.has("admin")) return "/admin";
  if (roles.has("teacher")) return "/teacher";
  if (roles.has("parent")) return "/parent";
  if (viewer.isPlatformAdmin) return "/platform";
  return "/join";
}
