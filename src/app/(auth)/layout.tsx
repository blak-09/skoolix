import { redirect } from "next/navigation";
import { usesServerData } from "@/server/backend-mode";
import { AppProviders } from "@/components/app-providers";
import { AuthShell } from "@/components/auth/auth-shell";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await usesServerData()) redirect("/login");
  return (
    <AppProviders>
      <AuthShell>{children}</AuthShell>
    </AppProviders>
  );
}
