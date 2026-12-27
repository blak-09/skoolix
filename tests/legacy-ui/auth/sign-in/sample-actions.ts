"use server";

import { redirect } from "next/navigation";
import { clearFlowCookie, sessionUserId, setFlowCookie } from "@/server/session";
import { samplePassword } from "./sample-password";

// A public walkthrough marker only. Never create a user, membership or live session.
export async function enterSample(_previous: string, form: FormData): Promise<string> {
  if (await sessionUserId()) redirect("/live");
  const role = form.get("role");
  if (role !== "teacher" && role !== "parent" && role !== "admin") return "Choose a demo role.";
  if (form.get("password") !== samplePassword) return "Use the demo password shown below.";
  await setFlowCookie("skx_sample", "fixtures", 3600);
  redirect("/" + role);
}

export async function exitSample() {
  await clearFlowCookie("skx_sample");
  redirect("/login");
}
