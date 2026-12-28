import { localOtpHarness } from "@/server/backend-mode";
import { redirect } from "next/navigation";
import { getViewer } from "@/server/viewer";

/** Send each person to their own real screen. */
export default async function LiveHome() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (!viewer.fullName?.trim() && !localOtpHarness()) redirect("/live/account?welcome=1");
  if (viewer.memberships.length + Number(viewer.isPlatformAdmin) > 1)
    redirect("/live/account?choose=1");
  if (viewer.isPlatformAdmin) redirect("/live/platform");
  const membership=viewer.memberships[0];
  redirect(membership ? "/live/"+membership.role : "/live/join");
}
