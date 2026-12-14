import type { Metadata, Viewport } from "next";
import { Caveat, Inter, Kalam, Noto_Sans_Devanagari, Space_Grotesk } from "next/font/google";
import { getLocale, getTranslations } from "next-intl/server";
import { SITE_URL } from "@/components/marketing/seo";
import { siteThemeScript } from "@/components/marketing/site-theme-script";
import "./globals.css";

// next/font downloads these at build time and serves them from our own domain:
// no request to Google from the browser.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk", display: "swap" });
// Only the two fonts every page uses are fetched first. Hindi and handwriting fonts load
// when a page actually shows them, so English pages paint sooner on a slow connection.
const deva = Noto_Sans_Devanagari({ subsets: ["devanagari"], weight: ["400", "500", "600", "700"], variable: "--font-deva", display: "swap", preload: false });
const caveat = Caveat({ subsets: ["latin"], variable: "--font-caveat", display: "swap", preload: false });
const kalam = Kalam({ subsets: ["devanagari"], weight: ["400"], variable: "--font-hand-deva", display: "swap", preload: false });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app");
  return { metadataBase: new URL(SITE_URL), title: { default: "Skoolix AI", template: "%s · Skoolix AI" }, description: t("tagline") };
}

export const viewport: Viewport = { themeColor: "#14213D", width: "device-width", initialScale: 1 };

// Apply the saved school theme before first paint, so the colour does not flash.
const themeScript = `try{var s=JSON.parse(localStorage.getItem("skoolix-demo-settings")||"{}");if(s.state&&s.state.themeId)document.documentElement.dataset.theme=s.state.themeId}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslations("ui");
  return (
    <html lang={locale} className={`${inter.variable} ${grotesk.variable} ${deva.variable} ${caveat.variable} ${kalam.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript + siteThemeScript }} />
      </head>
      <body className="min-h-dvh">
        <a href="#main" className="sr-only left-2 top-2 z-[70] rounded-md bg-navy px-4 py-3 font-semibold text-white focus:not-sr-only focus:fixed">
          {t("skipToContent")}
        </a>
        {/* The website renders its words on the server; only the app (AppProviders) sends text to the browser. */}
        {children}
      </body>
    </html>
  );
}
