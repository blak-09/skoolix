import { redirect } from "next/navigation";
import { usesServerData } from "@/server/backend-mode";
import { AppProviders } from "@/components/app-providers";
import { AppShell } from "@/components/layout/app-shell";
import { readFlowCookie, sessionUserId } from "@/server/session";
import { exitSample } from "@/app/(auth)/sign-in/sample-actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const hosted = await usesServerData();
  if (hosted && await sessionUserId()) redirect("/live");
  if (hosted && await readFlowCookie("skx_sample") !== "fixtures") redirect("/login");
  return (
    <AppProviders>
      <form action={exitSample} className="flex flex-wrap items-center justify-between gap-2 bg-navy px-5 py-2 text-white print:hidden">
        <span>Demo only · Sample data · Do not enter real student details</span>
        <button type="submit" className="min-h-11 font-semibold underline">Exit demo</button>
      </form>
      <AppShell>{children}</AppShell>
    </AppProviders>
  );
}
