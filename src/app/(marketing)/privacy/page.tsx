import { LegalPage } from "@/components/marketing/legal-page";
import { pageMetadata } from "@/components/marketing/seo";

export const generateMetadata = () => pageMetadata("privacy", "/privacy");

export default function Page() {
  return <LegalPage ns="privacy" />;
}
