import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

/**
 * The public address of the website. Set NEXT_PUBLIC_SITE_URL once the domain is bought.
 * Until then, on Vercel, the production address Vercel provides is used (e.g. skoolix-gilt.vercel.app).
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
).replace(/\/$/, "");

/** Title, description, canonical link and share card for one marketing page. */
export async function pageMetadata(ns: string, path: string): Promise<Metadata> {
  const t = await getTranslations(`mkt.${ns}`);
  const title = t("metaTitle");
  const description = t("metaDescription");
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: "Skoolix AI", type: "website", locale: "en_IN" },
  };
}
