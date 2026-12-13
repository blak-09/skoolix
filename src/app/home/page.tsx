import { redirect } from "next/navigation";
import { getViewer, homePathFor } from "@/lib/viewer";

/** After login: send each person to their own area. */
export default async function HomeRouter() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  redirect(homePathFor(viewer));
}
