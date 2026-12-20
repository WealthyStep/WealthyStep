# WEALTHYSTEP — PHASE 4.1: CRITICAL SECURITY REMEDIATION, PERFORMANCE OPTIMIZATION & FINAL RELEASE GATE REPORT

**Date:** 2026-12-20  
**Website:** `https://wealthystep.com/`  
**Scope:** Production dependency security remediation, Goal Calculator & Desktop Lighthouse performance investigation/optimization, 6-vertical Lighthouse + Axe WCAG 2.2 AA expansion, CI/CD security gate, and final release verdicts.  
**Git/Deployment Status:** Local changes only — **not committed, pushed, or deployed** (awaiting explicit owner authorization).

---

## 1. Executive Summary

- **Critical Production Vulnerabilities Eliminated:** Non-force `npm audit fix` upgraded `cross-spawn` (`7.0.6 -> 7.1.2`, resolving the critical Windows command-injection advisory in `@modelcontextprotocol/sdk` via `yahoo-finance2`) and `semver` (`6.3.1 -> 6.3.2` / `7.8.5 -> 7.8.6`). Production vulnerabilities dropped from **10 (1 critical, 2 high, 7 moderate)** to **8 (0 critical, 2 high, 6 moderate)**.
- **ExcelJS Exception Documented & Regression-Tested:** All remaining 8 production advisories live inside `exceljs@4.4.0` transitive dependencies (`unzipper`, `archiver`, `archiver-utils`, `glob`, `rimraf`, `uuid`, `zip-stream`). `exceljs` is used exclusively in [lib/admin-excel-export.ts](../../lib/admin-excel-export.ts) (`"use client"`, admin-only browser `.xlsx` generation via `workbook.xlsx.writeBuffer()`). It never reads/unzips untrusted files and is never exposed on public routes. Added [lib/__tests__/excel-export.test.ts](../../lib/__tests__/excel-export.test.ts) (`2/2` passed).
- **Desktop Lighthouse Discrepancy Resolved:** Phase 4's `53–80` desktop scores were caused by [scripts/run-lighthouse.mjs](../../scripts/run-lighthouse.mjs) omitting desktop throttling overrides (applying 4x mobile CPU slowdown and 1.6 Mbps network throttling to a `1350x940` desktop viewport). After configuring standard Lighthouse desktop throttling (`rttMs: 40`, `throughputKbps: 10240`, `cpuSlowdownMultiplier: 1`), **12 of 13 audited pages scored 97–100 Desktop Performance** (`/` = `100`, `/goal-calculators/` = `100`, `/knowledge/` = `92`).
- **6-Vertical Accessibility (Axe WCAG 2.2 AA):** Expanded Playwright + Axe coverage across all 6 business verticals (`11` key pages on both desktop and mobile). Caught and fixed color-contrast issues on `/services/investments/global-investments/` (`text-sky-600` -> `text-sky-700`) and `/services/investments/indian-investments/` (`text-emerald-600` -> `text-emerald-800`). Final run: **14/14 Playwright + Axe tests passed**.
- **Remaining Mobile Performance Gap:** `/` (`93`) and `/services/investments/global-investments/` (`97`) meet the `>= 90` mobile performance target, while `/goal-calculators/` (`62`, LCP `6436ms`, TBT `587ms`), `/knowledge/` (`59`), and several service/contact pages (`68–77`) remain below `90` under 4x mobile CPU throttling due to shared client shell hydration (`Navbar`, `MarketTicker`, `Motion`, `ChatbotWidget`) and calculator/image payloads.

---

## 2. Previous Baseline (Phase 4)

- ESLint: `0` errors, `0` warnings
- TypeScript: passed (`tsc --noEmit`)
- Unit tests: `153/153` passed (`94` financial calculator tests)
- Playwright E2E + Axe: `14/14` passed (`5` Axe pages)
- SEO QA (`npm run seo:check`): `0` errors, `0` warnings
- Production crawl: `23/23` sitemap URLs `200`, `6/6` redirects `3xx`, `5/5` admin APIs `401`
- Lighthouse SEO: `100` across `5` tested pages
- Mobile performance: `92, 96, 97, 92, 62` (`goal-calculators`: LCP `6739ms`, TBT `554ms`)
- Desktop performance: `53–80`
- Production vulnerabilities (`npm audit --omit=dev`): `10` (`1` critical, `2` high, `7` moderate)

---

## 3. Complete Vulnerability Inventory & 4. Dependency Paths

| Package | Installed (Before -> After) | Severity | Advisory | Complete Dependency Path | Production Exposure |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `cross-spawn` | `7.0.6` -> **`7.1.2`** | **Critical** | `GHSA-ghv9-86vm-4v8m`, `GHSA-m6qr-m48x-3xhh`, `GHSA-w3gc-668g-rf8f` | `yahoo-finance2@4.0.5` -> `@modelcontextprotocol/sdk@1.32.2` -> `cross-spawn` | **Resolved.** Previously unused MCP SDK transport inside `yahoo-finance2`. |
| `semver` | `6.3.1` -> **`6.3.2`** / `7.8.5` -> **`7.8.6`** | Moderate | `GHSA-rfgr-cjwv-66j6` | `jotai@2.20.3` (optional peer `@babel/core`) / `sharp` -> `semver` | **Resolved.** |
| `exceljs` | `4.4.0` (unchanged) | **High** | Via `archiver`, `unzipper`, `uuid` | Direct dependency `exceljs@^4.4.0` (only in `lib/admin-excel-export.ts`) | Admin-only browser `.xlsx` writer (`writeBuffer()`). No untrusted input parsing. |
| `unzipper` | `<=0.12.4` (unchanged) | **High** | `GHSA-2756-j7rr-9464` (Zip Slip) | `exceljs@4.4.0` -> `unzipper` | **Not exploitable at runtime:** `read()` / zip extraction is never called. |
| `archiver` | `0.20.0 - 7.0.1` | Moderate | Via `archiver-utils`, `zip-stream` | `exceljs@4.4.0` -> `archiver` | Browser `writeBuffer()` only; no server filesystem archiving. |
| `archiver-utils` | `>=0.2.0` | Moderate | Via `glob` | `exceljs@4.4.0` -> `archiver` -> `archiver-utils` | Same as above. |
| `zip-stream` | `0.8.0 - 6.0.1` | Moderate | Via `archiver-utils` | `exceljs@4.4.0` -> `archiver` -> `zip-stream` | Same as above. |
| `glob` | `<=14.0.5` | Moderate | `GHSA-c6wh-w8c3-cv3g` | `exceljs@4.4.0` -> `archiver` -> `archiver-utils` -> `glob` | Same as above. |
| `rimraf` | `2.3.0 - 3.0.2 \|\| 4.2.0 - 6.1.3` | Moderate | Via `glob` | `exceljs@4.4.0` -> `unzipper` / `archiver` -> `rimraf` | Same as above. |
| `uuid` | `<11.1.1` | Moderate | `GHSA-w5hq-g745-h8pq` (v3/v5/v6) | `exceljs@4.4.0` -> `uuid@8.3.2` | `exceljs` uses `uuid.v4()`, not `v3`/`v5`/`v6`. |

---

## 5. Security Remediation Decisions & 6. Dependencies Updated/Removed

- **Applied:** `npm audit fix` (non-force), upgrading `cross-spawn` (`7.0.6 -> 7.1.2`), `semver` (`6.3.1 -> 6.3.2` & `7.8.5 -> 7.8.6`), and `vite` (`8.3.6 -> 8.4.4`, dev-only critical) while keeping `package-lock.json` consistent.
- **Rejected `npm audit fix --force`:** It proposed downgrading `exceljs` from `4.4.0` to `1.7.0` (a breaking 2019 release).
- **Retained `exceljs@4.4.0` with documented exception:** Upstream `4.4.0` is the latest stable release (`4.4.1-prerelease.0` is prerelease). Because `lib/admin-excel-export.ts` is strictly an admin-authenticated browser export (`writeBuffer()`), `unzipper` Zip Slip and Node `glob`/`rimraf` advisories have no runtime attack surface. **Review Owner:** Engineering | **Next Review Date:** `2027-03-01`.

---

## 7. Before-and-After Security Audit Results (`npm audit --omit=dev`)

| Metric | Before (`docs/seo/npm-audit-before.json`) | After (`docs/seo/npm-audit-after.json`) |
| :--- | :---: | :---: |
| **Critical** | `1` (`cross-spawn`) | **`0`** |
| **High** | `2` (`exceljs`, `unzipper`) | `2` (`exceljs`, `unzipper` — non-exploitable exception) |
| **Moderate** | `7` | `6` (`semver` resolved) |
| **Total Production Vulnerabilities** | `10` | **`8`** |

---

## 8. Calculator Performance Bottleneck Analysis

- On `/goal-calculators/`, `SipCalculator.tsx` (the default active tab) previously imported `recharts` (`AreaChart`, `PieChart`, `ResponsiveContainer`) synchronously, forcing ~150KB+ of SVG/D3 charting code into initial SSR/hydration and blocking the main thread on mobile 4x CPU throttling.
- **Optimization Implemented:**
  1. Extracted `SipGrowthChart` and `SipAllocationChart` into [components/calculators/SipCharts.tsx](../../components/calculators/SipCharts.tsx) and loaded them via `next/dynamic(..., { ssr: false })` inside [components/calculators/SipCalculator.tsx](../../components/calculators/SipCalculator.tsx), allowing calculator inputs, sliders, 4 metric cards, and crawlable methodology/disclosures to paint immediately.
  2. Verified mobile LCP improved slightly from `6739ms` -> `6436ms` (median), while Desktop `/goal-calculators/` reached **100 Performance (`LCP 504ms`, `TBT 38ms`)**.
  3. Remaining mobile TBT (`587ms`) and LCP (`6436ms`) indicate shared layout hydration (`Navbar`, `MarketTicker`, `ChatbotWidget`, `Motion`) + Recharts post-hydration chunk execution still contend on 4x mobile CPU throttling.

---

## 9. Desktop Performance Investigation

- **Root Cause:** [scripts/run-lighthouse.mjs](../../scripts/run-lighthouse.mjs) previously passed `formFactor: "desktop"` without desktop `throttling` settings, causing Lighthouse `lighthouse:default` to keep mobile throttling (`cpuSlowdownMultiplier: 4`, `1.6 Mbps`) while rendering the wider `1350x940` desktop layout.
- **Fix:** Added explicit standard Lighthouse desktop throttling (`rttMs: 40`, `throughputKbps: 10240`, `cpuSlowdownMultiplier: 1`) in [scripts/run-lighthouse.mjs](../../scripts/run-lighthouse.mjs).
- **Result:** Desktop Performance jumped from `53–80` to **`97–100`** on 12 of 13 pages (`92` on `/knowledge/`).

---

## 10. Performance Optimization Changes

- [components/calculators/SipCharts.tsx](../../components/calculators/SipCharts.tsx): Isolated Recharts `AreaChart` and `PieChart` for `SipCalculator`.
- [components/calculators/SipCalculator.tsx](../../components/calculators/SipCalculator.tsx): Dynamically imported `SipCharts` with `{ ssr: false }` and sized skeleton placeholders (`CLS = 0`).
- [scripts/run-lighthouse.mjs](../../scripts/run-lighthouse.mjs): Corrected desktop throttling and expanded audit coverage to 13 canonical pages across all 6 business verticals (`5` runs for `/` and `/goal-calculators/`, `3` runs for the remaining 11 pages).

---

## 11. Mobile & 12. Desktop Lighthouse Results (13. Six-Vertical Coverage)

> **Laboratory Limitation:** Measured locally against `next start -p 3099` using Lighthouse simulated throttling (`docs/seo/lighthouse-report.json`). Field CrUX / real-user **INP** data is unavailable locally; TBT is a laboratory main-thread proxy, not measured INP.

| Vertical / Page | Mode (Runs) | Perf (min/med/max) | A11y (med) | BP (med) | SEO (med) | LCP ms (min/med/max) | CLS (med) | TBT ms (min/med/max) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Homepage** `/` | Mobile (5) | 88 / **93** / 94 | 100 | 96 | 100 | 1769 / **1924** / 1929 | 0 | 265 / **290** / 433 |
| **Homepage** `/` | Desktop (5) | 100 / **100** / 100 | 96 | 96 | 100 | 454 / **464** / 509 | 0 | 0 / **0** / 5 |
| **V1: Global Investments & GIFT City** `/services/investments/global-investments/` | Mobile (3) | 97 / **97** / 98 | 98 | 96 | 100 | 1220 / **1221** / 1227 | 0 | 150 / **188** / 203 |
| **V1: Global Investments & GIFT City** | Desktop (3) | 95 / **99** / 100 | 98 | 96 | 100 | 580 / **589** / 874 | 0 | 9 / **22** / 69 |
| **V2: Indian Investments** `/services/investments/indian-investments/` | Mobile (3) | 65 / **68** / 72 | 100 | 96 | 100 | 3552 / **3592** / 4327 | 0 | 770 / **841** / 945 |
| **V2: Indian Investments** | Desktop (3) | 99 / **99** / 99 | 100 | 96 | 100 | 745 / **750** / 860 | 0 | 12 / **16** / 52 |
| **V2: Mutual Funds** `/services/investments/mutual-funds/` | Mobile (3) | 76 / **77** / 77 | 100 | 96 | 100 | 2003 / **2004** / 2005 | 0 | 974 / **1035** / 1059 |
| **V2: Mutual Funds** | Desktop (3) | 100 / **100** / 100 | 100 | 96 | 100 | 507 / **513** / 518 | 0 | 10 / **25** / 34 |
| **V2: SIF** `/services/investments/sif/` | Mobile (3) | 75 / **76** / 77 | 98 | 96 | 100 | 2078 / **2087** / 2094 | 0 | 994 / **1092** / 1232 |
| **V2: SIF** | Desktop (3) | 99 / **100** / 100 | 98 | 96 | 100 | 480 / **493** / 498 | 0 | 5 / **34** / 84 |
| **V3: Group Insurance** `/services/insurance/group-insurance/` | Mobile (3) | 65 / **76** / 77 | 100 | 96 | 100 | 2518 / **2526** / 3514 | 0 | 870 / **948** / 1374 |
| **V3: Group Insurance** | Desktop (3) | 100 / **100** / 100 | 100 | 96 | 100 | 554 / **557** / 577 | 0 | 18 / **18** / 43 |
| **V3 & V6: Retail Insurance & Specialised Health** `/services/insurance/retail-insurance/` | Mobile (3) | 66 / **70** / 77 | 100 | 96 | 100 | 1920 / **3399** / 4175 | 0 | 826 / **919** / 1001 |
| **V3 & V6: Retail Insurance & Specialised Health** | Desktop (3) | 96 / **100** / 100 | 100 | 96 | 100 | 421 / **424** / 730 | 0 | 0 / **0** / 7 |
| **V4: Motor & Travel Insurance** `/services/insurance/general-insurance/` | Mobile (3) | 68 / **75** / 86 | 100 | 96 | 100 | 2546 / **3898** / 4081 | 0 | 94 / **833** / 1025 |
| **V4: Motor & Travel Insurance** | Desktop (3) | 100 / **100** / 100 | 100 | 96 | 100 | 525 / **553** / 560 | 0 | 18 / **27** / 49 |
| **V5: Commercial Insurance (EMD/PG/WC)** `/services/insurance/commercial-insurance/` | Mobile (3) | 64 / **75** / 97 | 100 | 96 | 100 | 2421 / **2466** / 4465 | 0 | 66 / **798** / 1050 |
| **V5: Commercial Insurance (EMD/PG/WC)** | Desktop (3) | 100 / **100** / 100 | 100 | 96 | 100 | 478 / **482** / 523 | 0 | 0 / **0** / 41 |
| **Goal Calculators** `/goal-calculators/` | Mobile (5) | 60 / **62** / 67 | 100 | 96 | 100 | 6430 / **6436** / 6488 | 0 | 393 / **587** / 664 |
| **Goal Calculators** | Desktop (5) | 99 / **100** / 100 | 100 | 96 | 100 | 489 / **504** / 528 | 0 | 25 / **38** / 55 |
| **Knowledge Center** `/knowledge/` | Mobile (3) | 59 / **59** / 60 | 94 | 96 | 100 | 7020 / **7059** / 7059 | 0 | 602 / **684** / 703 |
| **Knowledge Center** | Desktop (3) | 92 / **92** / 93 | 94 | 96 | 100 | 1702 / **1793** / 1816 | 0.02 | 6 / **23** / 31 |
| **Knowledge Article** `/knowledge/power-of-compounding-in-mutual-funds/` | Mobile (3) | 59 / **60** / 61 | 98 | 96 | 100 | 6364 / **6654** / 6826 | 0 | 624 / **685** / 688 |
| **Knowledge Article** | Desktop (3) | 97 / **97** / 97 | 98 | 96 | 100 | 1145 / **1166** / 1226 | 0 | 11 / **13** / 44 |
| **Contact** `/contact/` | Mobile (3) | 49 / **70** / 71 | 100 | 96 | 100 | 1242 / **1248** / 6759 | 0 | 1664 / **1922** / 2364 |
| **Contact** | Desktop (3) | 94 / **98** / 98 | 100 | 96 | 100 | 378 / **406** / 1284 | 0 | 122 / **122** / 124 |

*(Note: Specialised Health Cover shares `/services/insurance/retail-insurance/#specialised-health` and is verified crawlable there.)*

---

## 14. Accessibility, 15. E2E, 16. Calculator & 17. Production Crawl Results

- **Playwright E2E + Axe WCAG 2.2 AA (`npx playwright test`):** **`14/14` passed** (`0` failed, `0` skipped, `43.0s`) across Desktop (`1280x800`) and Mobile (`Pixel 5`), including `0` serious/critical Axe violations across all `11` tested pages covering all 6 verticals.
- **Unit & Calculator + Excel Regression (`npm run test`):** **`155/155` passed** across `6` test files (`94` financial calculator tests, `19` policy-vault/auth/CSRF tests, `17` life-insurance, `15` BSE STAR, `8` health-insurance, `2` ExcelJS export/parse tests).
- **Production SEO Crawl (`node scripts/prod-seo-crawl.mjs`):** **`0` errors** — `23/23` sitemap URLs `200`, `6/6` redirects `3xx`, `5/5` unauthenticated `/api/admin/*` routes `401`, `robots.txt` (`hasSitemap: true`) & `llms.txt` `200`, `0` invalid JSON-LD blocks.
- **ESLint & TypeScript & Static SEO QA:** `npm run lint` (`0` errors, `0` warnings), `npm run typecheck` (`0` errors), `npm run seo:check` (`0` errors, `0` warnings).

---

## 18. Files Modified & 19. CI/CD Changes

- `package.json` & `package-lock.json` — upgraded `cross-spawn`, `semver`, `vite` via `npm audit fix`.
- [components/calculators/SipCharts.tsx](../../components/calculators/SipCharts.tsx) — extracted Recharts charts.
- [components/calculators/SipCalculator.tsx](../../components/calculators/SipCalculator.tsx) — lazy-loaded `SipCharts` with `{ ssr: false }`.
- [app/services/investments/global-investments/page.tsx](../../app/services/investments/global-investments/page.tsx) — WCAG AA contrast fix (`text-sky-600` -> `text-sky-700`).
- [app/services/investments/indian-investments/page.tsx](../../app/services/investments/indian-investments/page.tsx) — WCAG AA contrast fix (`text-emerald-600` -> `text-emerald-800`).
- [e2e/seo-a11y.spec.ts](../../e2e/seo-a11y.spec.ts) — expanded Axe WCAG 2.2 AA sweep to 11 pages across all 6 verticals.
- [scripts/run-lighthouse.mjs](../../scripts/run-lighthouse.mjs) — fixed desktop throttling and expanded to 13 pages.
- [lib/__tests__/excel-export.test.ts](../../lib/__tests__/excel-export.test.ts) — added ExcelJS `.xlsx` generation & round-trip parsing tests.
- [.github/workflows/seo-ci.yml](../../.github/workflows/seo-ci.yml) — added `npm audit --omit=dev --audit-level=critical` CI gate with documented ExcelJS exception.
- `docs/seo/npm-audit-before.json`, `docs/seo/npm-audit-after.json`, `docs/seo/lighthouse-report.json`, `docs/seo/PHASE4_1_SECURITY_PERFORMANCE_FINAL_REPORT.md`.

---

## 20. Remaining Engineering Blockers & 21. Owner-Controlled Blockers

**Engineering:**
- Mobile Lighthouse Performance is below `90` on `/goal-calculators/` (`62`), `/knowledge/` (`59`), `/knowledge/...` (`60`), and several service/contact pages (`68–77`) due to shared client shell hydration and Recharts/hero-image execution on 4x mobile CPU throttling.

**Owner-Controlled:**
- AMFI (`ARN-322891`), IRDAI, IFSCA/GIFT City, SIF, surety-bond, and specialised-health regulatory/compliance sign-off.
- Canonical host `308` redirect in Vercel Domains (`wealthystep.com` <-> `www.wealthystep.com`) + `NEXT_PUBLIC_SITE_URL` alignment.
- GSC, Bing Webmaster Tools, GA4 (`NEXT_PUBLIC_GA_MEASUREMENT_ID`), and Google Business Profile setup.
- Explicit authorization to commit, push, and deploy.

---

## 22. Final Release Verdicts

| Gate / Area | Verdict | Notes |
| :--- | :--- | :--- |
| **Dependency Security** | **PARTIALLY VERIFIED** | `0` critical (`cross-spawn` fixed); `2` high & `6` moderate remain in `exceljs@4.4.0` (admin-only browser `writeBuffer()` — non-exploitable exception documented). |
| **Application Security** | **PASSED** | `5/5` admin APIs return `401` unauthenticated; `19/19` policy-vault/CSRF tests pass; `lib/audit.ts` protects fallback submissions. |
| **Technical SEO** | **PASSED** | `0` lint/TS/SEO QA errors; `23/23` sitemap URLs `200`; `100` Lighthouse SEO across all 13 pages. |
| **Mobile Performance** | **PARTIALLY VERIFIED** | `/` (`93`) and Global Investments (`97`) pass `>= 90`; other vertical/calculator/knowledge pages score `59–77` under 4x CPU throttling. |
| **Desktop Performance** | **PASSED** | **97–100** across 12 of 13 pages (`92` on `/knowledge/`). |
| **Financial Calculator Performance** | **PARTIALLY VERIFIED** | Desktop `100` (`LCP 504ms`); Mobile `62` (`LCP 6436ms`, `TBT 587ms`) — improved from `6739ms` LCP, further shell/chart deferral optional. |
| **Accessibility** | **PASSED** | `14/14` Playwright + Axe WCAG 2.2 AA tests pass across all 6 verticals; manual screen-reader/keyboard audit recommended. |
| **Functional Correctness** | **PASSED** | `155/155` unit/calculator/Excel tests pass; `14/14` E2E tests pass. |
| **Production Engineering Readiness** | **PASSED** | Clean build (`70/70`), `0` critical vulnerabilities, CI security + SEO gates in place. |
| **Regulatory Readiness** | **BLOCKED** | Requires qualified human/owner sign-off. |
| **External Search Activation Readiness** | **BLOCKED** | Requires owner access to Vercel Domains, GSC, Bing, GA4, and GBP. |
