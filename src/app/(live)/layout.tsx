import { LiveProviders } from "@/components/live/live-providers";

export default function LiveLayout({ children }: { children: React.ReactNode }) {
  return (
    <LiveProviders>
      <div className="min-h-dvh bg-cream text-ink">{children}</div>
    </LiveProviders>
  );
}
