import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const errors = [];
const warnings = [];

function checkFileExists(relPath) {
  const full = path.join(rootDir, relPath);
  if (!fs.existsSync(full)) {
    errors.push(`Missing required SEO file: ${relPath}`);
    return null;
  }
  return fs.readFileSync(full, "utf8");
}

// 1. Check lib/seo.ts for duplicate titles/descriptions and localhost leaks
const seoSource = checkFileExists("lib/seo.ts");
if (seoSource) {
  if (/localhost|127\.0\.0\.1|vercel\.app/i.test(seoSource)) {
    errors.push("lib/seo.ts contains a non-production URL (localhost/127.0.0.1/vercel.app).");
  }

  const titleMatches = [...seoSource.matchAll(/title:\s*"([^"]+)"/g)].map((m) => m[1]);
  const descMatches = [...seoSource.matchAll(/description:\s*"([^"]+)"/g)].map((m) => m[1]);

  const checkDupes = (items, label) => {
    const seen = new Set();
    for (const item of items) {
      if (seen.has(item)) {
        warnings.push(`Duplicate ${label} in lib/seo.ts: "${item}"`);
      }
      seen.add(item);
    }
  };
  checkDupes(titleMatches, "title");
  checkDupes(descMatches, "description");
}

// 2. Check app/robots.ts
const robotsSource = checkFileExists("app/robots.ts");
if (robotsSource) {
  if (!robotsSource.includes("/sitemap.xml")) {
    errors.push("app/robots.ts does not reference /sitemap.xml.");
  }
  if (!robotsSource.includes('"/admin/"') || !robotsSource.includes('"/api/"')) {
    errors.push("app/robots.ts must disallow /admin/ and /api/.");
  }
}

// 3. Check app/sitemap.ts
const sitemapSource = checkFileExists("app/sitemap.ts");
if (sitemapSource) {
  if (/getPageRoutes\("app"\)/.test(sitemapSource)) {
    errors.push('app/sitemap.ts calls getPageRoutes("app"), which resolves to app/app and breaks static route discovery.');
  }
  for (const excluded of ["admin", "api", "insurance-form", "life-insurance-details", "feedback"]) {
    if (!sitemapSource.includes(`"${excluded}"`)) {
      errors.push(`app/sitemap.ts EXCLUDED_PATHS is missing "${excluded}".`);
    }
  }
}

// 4. Check components/seo/json-ld.tsx
const jsonLdSource = checkFileExists("components/seo/json-ld.tsx");
if (jsonLdSource) {
  if (!jsonLdSource.includes("\\u003c")) {
    errors.push("components/seo/json-ld.tsx must escape '<' to '\\u003c' to prevent script breakout.");
  }
  if (/linkedin\.com\/company\/wealthystep|twitter\.com\/wealthystep|instagram\.com\/wealthystep/i.test(jsonLdSource)) {
    errors.push("components/seo/json-ld.tsx contains unverified/mismatched social profile URLs.");
  }
}

// 5. Check public/llms.txt does not expose private routes
const llmsSource = checkFileExists("public/llms.txt");
if (llmsSource) {
  if (/\/admin|\/api\/|\/private\//i.test(llmsSource)) {
    errors.push("public/llms.txt exposes private/admin/API routes.");
  }
}

// 6. Verify all 6 business verticals have Service JSON-LD & canonical pages
const servicePages = [
  "app/services/investments/global-investments/page.tsx",
  "app/services/investments/indian-investments/page.tsx",
  "app/services/investments/mutual-funds/page.tsx",
  "app/services/investments/sif/page.tsx",
  "app/services/insurance/retail-insurance/page.tsx",
  "app/services/insurance/group-insurance/page.tsx",
  "app/services/insurance/general-insurance/page.tsx",
  "app/services/insurance/commercial-insurance/page.tsx",
];
for (const sp of servicePages) {
  const src = checkFileExists(sp);
  if (src && !src.includes("getServiceSchema")) {
    errors.push(`Service page missing getServiceSchema JSON-LD: ${sp}`);
  }
}

const faqComp = checkFileExists("components/services/ServiceFaq.tsx");
if (faqComp && !faqComp.includes("getFaqSchema")) {
  errors.push("components/services/ServiceFaq.tsx must emit FAQPage JSON-LD via getFaqSchema.");
}

// 7. Check for prohibited YMYL marketing claims in SEO registry & llms.txt
const ymylForbidden = /guaranteed\s+returns|risk-free\s+investment|assured\s+profits|number\s+one\s+financial\s+advisor/i;
if (seoSource && ymylForbidden.test(seoSource)) {
  errors.push("lib/seo.ts contains prohibited YMYL marketing claim.");
}
if (llmsSource && ymylForbidden.test(llmsSource)) {
  errors.push("public/llms.txt contains prohibited YMYL marketing claim.");
}

// 8. Verify public static page.tsx files export metadata (directly or via sibling layout.tsx) or redirect
const appDir = path.join(rootDir, "app");
const ignoredDirs = new Set(["api", "admin"]);
function scanPages(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (ignoredDirs.has(entry.name) || entry.name.startsWith(".")) continue;
      scanPages(path.join(dir, entry.name));
    } else if (entry.name === "page.tsx") {
      const fullPath = path.join(dir, entry.name);
      const rel = path.relative(rootDir, fullPath).replace(/\\/g, "/");
      const content = fs.readFileSync(fullPath, "utf8");
      const siblingLayoutPath = path.join(dir, "layout.tsx");
      const layoutContent = fs.existsSync(siblingLayoutPath)
        ? fs.readFileSync(siblingLayoutPath, "utf8")
        : "";
      const hasMeta =
        /export\s+(const\s+metadata|async\s+function\s+generateMetadata|function\s+generateMetadata)/.test(content) ||
        /export\s+(const\s+metadata|async\s+function\s+generateMetadata|function\s+generateMetadata)/.test(layoutContent) ||
        /(permanentRedirect|redirect)\(/.test(content);
      if (!hasMeta) {
        warnings.push(`Public page missing explicit metadata export (or sibling layout metadata): ${rel}`);
      }
    }
  }
}
scanPages(appDir);

console.log(`SEO QA Check Summary: ${errors.length} error(s), ${warnings.length} warning(s)`);
for (const w of warnings) console.warn(`  [WARN] ${w}`);
for (const e of errors) console.error(`  [ERROR] ${e}`);

if (errors.length > 0) {
  process.exit(1);
}
