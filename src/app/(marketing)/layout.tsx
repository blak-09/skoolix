import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingHeader } from "@/components/marketing/header";

/** Public website: rendered on the server, with only small interactive islands. */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <MarketingHeader />
      <main id="main" tabIndex={-1} className="focus:outline-none">
        {children}
      </main>
      <MarketingFooter />
    </>
  );
}
