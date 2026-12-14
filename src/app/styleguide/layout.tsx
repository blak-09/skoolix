import { AppProviders } from "@/components/app-providers";

export default function StyleguideLayout({ children }: { children: React.ReactNode }) {
  return <AppProviders>{children}</AppProviders>;
}
