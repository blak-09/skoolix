import { localOtpHarness } from "@/server/backend-mode";
import { redirect } from "next/navigation";
import { getViewer } from "@/server/viewer";

/** Send each person to their own real screen. */
export default async function LiveHome() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (!viewer.fullName?.trim() && !localOtpHarness()) redirect("/live/account?welcome=1");
  if (viewer.isPlatformAdmin) redirect("/live/platform");
  const roles = new Set(viewer.memberships.map((m) => m.role));
  if (roles.has("teacher")) redirect("/live/teacher");
  if (roles.has("parent")) redirect("/live/parent");
  if (roles.has("admin")) redirect("/live/admin");
  redirect("/live/join");
}
