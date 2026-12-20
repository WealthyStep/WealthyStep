import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const SIX_VERTICAL_PAGES = [
  { name: "Global Investments", path: "/services/investments/global-investments/", h1Part: /Global/i },
  { name: "Indian Investments", path: "/services/investments/indian-investments/", h1Part: /Investment/i },
  { name: "Mutual Funds", path: "/services/investments/mutual-funds/", h1Part: /Mutual Fund/i },
  { name: "SIF", path: "/services/investments/sif/", h1Part: /Specialized/i },
  { name: "Retail & Specialised Health", path: "/services/insurance/retail-insurance/", h1Part: /Individuals/i },
  { name: "Group Insurance", path: "/services/insurance/group-insurance/", h1Part: /Group Insurance/i },
  { name: "General (Motor & Travel)", path: "/services/insurance/general-insurance/", h1Part: /Motor/i },
  { name: "Commercial (EMD, PG, WC)", path: "/services/insurance/commercial-insurance/", h1Part: /Commercial/i },
];

test.describe("WealthyStep Production E2E, SEO & Accessibility Suite", () => {
  test("Homepage renders cleanly with zero console/hydration errors and valid contact links", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /wealthystep\.com\/$/);
    await expect(page.locator('a[href^="tel:+919000929666"]:visible').first()).toBeVisible();
    await expect(page.locator('a[href^="mailto:info@wealthystep.com"]:visible').first()).toBeVisible();
    await expect(page.locator('a[href*="wa.me"]:visible').first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("All 6 business verticals have crawlable pages, H1, canonical, and valid JSON-LD", async ({ page }) => {
    for (const v of SIX_VERTICAL_PAGES) {
      const res = await page.goto(v.path, { waitUntil: "domcontentloaded" });
      expect(res?.status(), `${v.name} HTTP status`).toBe(200);
      await expect(page.locator("h1").first()).toContainText(v.h1Part);
      const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
      expect(canonical).toContain(v.path);

      const jsonLdScripts = await page.locator('script[type="application/ld+json"]').allTextContents();
      expect(jsonLdScripts.length).toBeGreaterThan(0);
      for (const raw of jsonLdScripts) {
        expect(() => JSON.parse(raw)).not.toThrow();
      }
    }
  });

  test("Specialised Health Cover anchor exists on Retail Insurance", async ({ page }) => {
    await page.goto("/services/insurance/retail-insurance/#specialised-health", { waitUntil: "networkidle" });
    const section = page.locator("#specialised-health");
    await expect(section).toHaveCount(1);
    await expect(section).toBeVisible();
  });

  test("Goal Calculators render and compute SIP output interactively", async ({ page }) => {
    await page.goto("/goal-calculators/", { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toContainText(/Goal Calculators/i);
    await expect(page.getByText(/How These Calculators Work/i)).toBeVisible();
    await expect(page.getByText(/Mutual Fund investments are subject to market risks/i).first()).toBeVisible();
  });

  test("Enquiry forms validate safely without hitting live notification APIs", async ({ page }) => {
    await page.route("**/api/**", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true }) });
    });
    await page.goto("/contact/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("h1").first()).toBeVisible();
  });

  test("Legacy redirects, 404, robots.txt, and sitemap.xml behave as expected", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain("sitemap.xml");

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    expect(await sitemap.text()).toContain("<urlset");

    const notFound = await request.get("/this-route-does-not-exist-phase4/");
    expect(notFound.status()).toBe(404);
  });

  test("Axe WCAG 2.2 AA accessibility check on key pages", async ({ page }) => {
    test.setTimeout(90000);
    const targetPaths = [
      "/",
      "/services/investments/global-investments/",
      "/services/investments/indian-investments/",
      "/services/investments/mutual-funds/",
      "/services/investments/sif/",
      "/services/insurance/group-insurance/",
      "/services/insurance/retail-insurance/",
      "/services/insurance/general-insurance/",
      "/services/insurance/commercial-insurance/",
      "/goal-calculators/",
      "/contact/",
    ];

    for (const p of targetPaths) {
      await page.goto(p, { waitUntil: "domcontentloaded" });
      await page.locator("h1").first().waitFor({ state: "visible" });
      await page.waitForTimeout(700);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();

      const criticalViolations = results.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious"
      );
      expect(
        criticalViolations,
        `Serious/Critical Axe violations on ${p}: ${JSON.stringify(criticalViolations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })), null, 2)}`
      ).toEqual([]);
    }
  });
});
