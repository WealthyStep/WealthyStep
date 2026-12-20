import { MetadataRoute } from "next";
import { SITE_CONFIG } from "@/lib/seo";

const DISALLOWED_PATHS = [
  "/api/",
  "/admin/",
  "/private/",
  "/wp-admin/",
  "/wp-includes/",
  "/wp-json/",
  "/wp-content/",
  "/category/",
  "/tag/",
  "/author/",
  "/feed/",
  "/trackback/",
  "/xmlrpc.php",
  "/*.php$",
];

/**
 * Dynamic Next.js MetadataRoute.Robots Generator
 * Allows legitimate search and AI retrieval crawlers while excluding private/admin/legacy routes.
 */
export default function robots(): MetadataRoute.Robots {
  const siteUrl = SITE_CONFIG.siteUrl;

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: DISALLOWED_PATHS,
      },
      {
        userAgent: ["OAI-SearchBot", "ChatGPT-User", "PerplexityBot"],
        allow: "/",
        disallow: DISALLOWED_PATHS,
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
