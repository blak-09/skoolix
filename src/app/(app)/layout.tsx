import { redirect } from "next/navigation";
import { usesServerData } from "@/server/backend-mode";
import { AppProviders } from "@/components/app-providers";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (await usesServerData()) redirect("/live");
  return (
    <AppProviders>
      <AppShell>{children}</AppShell>
    </AppProviders>
  );
}
