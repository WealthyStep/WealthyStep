import fs from "node:fs";
import path from "node:path";

const BASE = process.env.CRAWL_BASE_URL || "http://127.0.0.1:3099";
const results = {
  baseUrl: BASE,
  timestamp: new Date().toISOString(),
  robots: null,
  llmsTxt: null,
  sitemapCount: 0,
  pages: [],
  redirects: [],
  privateChecks: [],
  errors: [],
};

async function fetchText(url, opts = {}) {
  const res = await fetch(url, opts);
  const text = await res.text();
  return { status: res.status, headers: Object.fromEntries(res.headers.entries()), text };
}

function extractTag(html, regex) {
  const m = html.match(regex);
  return m ? m[1].trim() : null;
}

function extractAllJsonLd(html) {
  const blocks = [];
  const regex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1]);
      blocks.push({ valid: true, data: parsed });
    } catch (err) {
      blocks.push({ valid: false, error: err.message });
    }
  }
  return blocks;
}

async function main() {
  // 1. robots.txt
  const robots = await fetchText(`${BASE}/robots.txt`);
  results.robots = { status: robots.status, hasSitemap: robots.text.includes("sitemap.xml") };
  if (robots.status !== 200 || !results.robots.hasSitemap) {
    results.errors.push(`robots.txt failed: status=${robots.status}`);
  }

  // 2. llms.txt
  const llms = await fetchText(`${BASE}/llms.txt`);
  results.llmsTxt = { status: llms.status, length: llms.text.length };
  if (llms.status !== 200 || llms.text.length < 100) {
    results.errors.push(`llms.txt failed: status=${llms.status}`);
  }

  // 3. sitemap.xml
  const sitemap = await fetchText(`${BASE}/sitemap.xml`);
  const locs = [...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  results.sitemapCount = locs.length;
  if (sitemap.status !== 200 || locs.length < 15) {
    results.errors.push(`sitemap.xml failed: status=${sitemap.status}, urls=${locs.length}`);
  }

  // 4. Crawl every URL from sitemap.xml against local production server
  for (const loc of locs) {
    const u = new URL(loc);
    const localUrl = `${BASE}${u.pathname}`;
    const page = await fetchText(localUrl, { redirect: "manual" });
    const title = extractTag(page.text, /<title[^>]*>([^<]*)<\/title>/i);
    const description = extractTag(page.text, /<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i);
    const canonical = extractTag(page.text, /<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']*)["']/i);
    const robotsMeta = extractTag(page.text, /<meta[^>]*name=["']robots["'][^>]*content=["']([^"']*)["']/i);
    const h1 = extractTag(page.text, /<h1[^>]*>([\s\S]*?)<\/h1>/i)?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() || null;
    const jsonLdBlocks = extractAllJsonLd(page.text);
    const invalidJsonLd = jsonLdBlocks.filter((b) => !b.valid);

    if (page.status !== 200) results.errors.push(`${u.pathname} returned ${page.status}`);
    if (!title) results.errors.push(`${u.pathname} missing <title>`);
    if (!description) results.errors.push(`${u.pathname} missing meta description`);
    if (!canonical) results.errors.push(`${u.pathname} missing canonical`);
    if (robotsMeta && /noindex/i.test(robotsMeta)) results.errors.push(`${u.pathname} has noindex in sitemap`);
    if (!h1) results.errors.push(`${u.pathname} missing <h1>`);
    if (invalidJsonLd.length > 0) results.errors.push(`${u.pathname} has invalid JSON-LD`);

    results.pages.push({
      path: u.pathname,
      status: page.status,
      title,
      hasDescription: Boolean(description),
      canonical,
      robotsMeta: robotsMeta || "index, follow",
      h1,
      jsonLdCount: jsonLdBlocks.length,
      invalidJsonLdCount: invalidJsonLd.length,
    });
  }

  // 5. Verify legacy redirects
  const redirectPaths = [
    "/investments",
    "/insurance",
    "/insurance-form/",
    "/life-insurance-details/",
    "/feedback",
    "/services/investments/gift-city/",
  ];
  for (const rp of redirectPaths) {
    const res = await fetchText(`${BASE}${rp}`, { redirect: "manual" });
    const location = res.headers["location"] || null;
    results.redirects.push({ path: rp, status: res.status, location });
    if (res.status < 300 || res.status >= 400) {
      results.errors.push(`Legacy redirect ${rp} returned ${res.status} instead of 3xx`);
    }
  }

  // 6. Verify multiple private admin API auth gates return 401
  const privateApis = [
    "/api/admin/forms/",
    "/api/admin/clients/",
    "/api/admin/insurance-proposals/",
    "/api/admin/audit-logs/",
    "/api/admin/storage/metrics/",
  ];
  for (const apiPath of privateApis) {
    const adminApi = await fetchText(`${BASE}${apiPath}`, { redirect: "manual" });
    results.privateChecks.push({ path: apiPath, status: adminApi.status });
    if (adminApi.status !== 401) {
      results.errors.push(`${apiPath} unauthenticated returned ${adminApi.status} instead of 401`);
    }
  }

  const outPath = path.join(process.cwd(), "docs", "seo", "prod-crawl-report.json");
  fs.writeFileSync(outPath, JSON.stringify(results, null, 2));
  console.log(`Production Crawl Complete: ${results.pages.length} sitemap URLs, ${results.redirects.length} redirects, ${results.errors.length} error(s).`);
  if (results.errors.length > 0) {
    for (const e of results.errors) console.error("  [CRAWL ERROR]", e);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
