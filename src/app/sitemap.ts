import type { MetadataRoute } from "next";
import { SITE_URL } from "@/components/marketing/seo";

/** Public pages only. App screens (parent, teacher, admin) are never listed. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/product", "/for-schools", "/for-coaching", "/security", "/pricing", "/about", "/contact", "/request-demo", "/privacy", "/terms"];
  return pages.map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: "monthly", priority: p === "" ? 1 : p === "/contact" ? 0.9 : 0.7 }));
}
