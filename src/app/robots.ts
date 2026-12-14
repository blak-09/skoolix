import type { MetadataRoute } from "next";
import { SITE_URL } from "@/components/marketing/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/parent", "/teacher", "/admin", "/platform", "/styleguide", "/sign-in", "/api/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
