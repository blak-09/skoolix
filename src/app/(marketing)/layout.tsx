import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingHeader } from "@/components/marketing/header";
import { SmoothScroll } from "@/components/marketing/smooth-scroll";
import { WhatsAppButton } from "@/components/marketing/whatsapp-button";

/**
 * Public website: rendered on the server, with only small interactive islands.
 * Dark by default; the visitor can switch to light (remembered on this device).
 */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site min-h-dvh bg-s-bg">
      <SmoothScroll />
      <MarketingHeader />
      <main id="main" tabIndex={-1} className="focus:outline-none">
        {children}
      </main>
      <MarketingFooter />
      <WhatsAppButton />
    </div>
  );
}
