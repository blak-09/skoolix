import { redirect } from "next/navigation";
import { getViewer } from "@/server/viewer";

/** Send each person to their own real screen. */
export default async function LiveHome() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const roles = new Set(viewer.memberships.map((m) => m.role));
  if (roles.has("teacher")) redirect("/live/teacher");
  if (roles.has("parent")) redirect("/live/parent");
  if (roles.has("admin")) redirect("/live/admin");
  redirect("/live/join");
}
