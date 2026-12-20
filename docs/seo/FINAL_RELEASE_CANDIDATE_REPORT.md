# WEALTHYSTEP — PHASE 4.2: FINAL RELEASE CANDIDATE REPORT

**Date:** 2026-12-20  
**Target Website:** `https://wealthystep.com/`  
**Scope:** Remaining ExcelJS security risk closure, CI security gate correction, independent mobile performance profiling & optimization, bundle isolation, controlled Lighthouse verification, final regression suite, and release freeze.  
**Git/Deployment Status:** Release candidate frozen locally — **not committed, pushed, or deployed** (awaiting explicit owner authorization).

---

## 1. Final Engineering Verdict

| Gate / Area | Verdict | Verified Evidence |
| :--- | :--- | :--- |
| **Dependency Security** | **PARTIALLY VERIFIED (Release Gate Active)** | `0` critical (`cross-spawn` fixed); `2` high (`exceljs`, `unzipper`) & `6` moderate remain in `exceljs@4.4.0`. CI gate tightened to `--audit-level=high` so unresolved high advisories remain visible release blockers until security-reviewer sign-off or upstream patch. |
| **Application Security** | **PASSED** | `5/5` admin APIs return `401` unauthenticated; `19/19` policy-vault/CSRF tests pass; `lib/audit.ts` protects fallback submissions; `lib/admin-excel-export.ts` neutralizes formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`). |
| **Technical SEO** | **PASSED** | `npm run seo:check`: `0` errors, `0` warnings; `node scripts/prod-seo-crawl.mjs`: `23/23` sitemap URLs `200`, `6/6` redirects `3xx`, `robots.txt` + `llms.txt` `200`, `0` invalid JSON-LD blocks; Lighthouse SEO = `100` on all audited pages. |
| **Mobile Performance** | **PARTIALLY VERIFIED** | `/` (`92`), Global Investments (`97`), and Indian Investments (`90`) meet `>= 90`; `/contact/` improved `70 -> 88` (TBT `1922ms -> 481ms`), `/knowledge/` `59 -> 75` (TBT `684ms -> 100ms`), `/goal-calculators/` `60` (TBT `659ms`, LCP `6496ms`). |
| **Desktop Performance** | **PASSED** | `93–100` across all audited pages (`/` `99`, `/goal-calculators/` `100`, `/contact/` `100`, `/services/investments/indian-investments/` `99`, `/knowledge/power-of-compounding-in-mutual-funds/` `98`, `/knowledge/` `93`). |
| **Accessibility** | **PASSED** | `14/14` Playwright + Axe WCAG 2.2 AA tests pass across Desktop (`1280x800`) and Mobile (`Pixel 5`) covering all 6 business verticals. *(Manual keyboard/screen-reader review still recommended.)* |
| **Functional Correctness** | **PASSED** | `155/155` unit tests (`94` calculator, `2` ExcelJS + formula-injection, `19` policy-vault, `40` form validations) and `14/14` Playwright E2E tests pass. |
| **Production Engineering Readiness** | **PASSED (with Security-Reviewer Sign-Off Pending on ExcelJS)** | Clean production build (`70/70`), `0` lint/TS/SEO errors, `exceljs` dynamically isolated (`909 KB` chunk never loaded on public routes). |
| **Regulatory & External Search Readiness** | **BLOCKED (Owner-Controlled)** | Requires AMFI/IRDAI/IFSCA/SIF/surety/specialised-health verification, Vercel `308` domain redirect, GSC, Bing, GA4, GBP, and deployment authorization. |

---

## 2. Security Advisory Inventory & Exception Approval Status

Verified via `npm audit --omit=dev --json`, `npm ls exceljs`, and `npm explain exceljs`:

- **Total Production Advisories:** `8` (`0` critical, `2` high, `6` moderate) — down from `10` (`1` critical, `2` high, `7` moderate).
- **Remaining Advisories (All Transitive via Direct Dependency `exceljs@4.4.0`):**

| Package | Installed | Severity | Advisory | Dependency Path | Reachability & Exploitability Analysis |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `exceljs` | `4.4.0` | **High** | Via `archiver`, `unzipper`, `uuid` | Root -> `exceljs@4.4.0` | Imported dynamically (`await import("exceljs")`) only in [lib/admin-excel-export.ts](../../lib/admin-excel-export.ts) (`"use client"`, admin-only). Never included in public landing page bundles. |
| `unzipper` | `<=0.12.4` | **High** | `GHSA-2756-j7rr-9464` (Zip Slip) | `exceljs@4.4.0` -> `unzipper` | **Not reachable:** Application only calls `workbook.xlsx.writeBuffer()`. `read()`, `readFile()`, and zip extraction are never invoked in production. |
| `archiver` | `0.20.0 - 7.0.1` | Moderate | Via `archiver-utils`, `zip-stream` | `exceljs@4.4.0` -> `archiver` | Browser-only `writeBuffer()` export; no server filesystem archiving. |
| `archiver-utils` | `>=0.2.0` | Moderate | Via `glob` | `exceljs@4.4.0` -> `archiver` -> `archiver-utils` | Same as above. |
| `zip-stream` | `0.8.0 - 6.0.1` | Moderate | Via `archiver-utils` | `exceljs@4.4.0` -> `archiver` -> `zip-stream` | Same as above. |
| `glob` | `<=14.0.5` | Moderate | `GHSA-c6wh-w8c3-cv3g` | `exceljs@4.4.0` -> `archiver` -> `archiver-utils` -> `glob` | Same as above. |
| `rimraf` | `2.3.0-3.0.2 \|\| 4.2.0-6.1.3` | Moderate | Via `glob` | `exceljs@4.4.0` -> `unzipper`/`archiver` -> `rimraf` | Same as above. |
| `uuid` | `<11.1.1` | Moderate | `GHSA-w5hq-g745-h8pq` | `exceljs@4.4.0` -> `uuid@8.3.2` | Advisory affects `v3`/`v5`/`v6` buffer bounds; `exceljs` uses `uuid.v4()`. |

- **ExcelJS Isolation & Formula-Injection Mitigation:**
  - Converted `exceljs` in [lib/admin-excel-export.ts](../../lib/admin-excel-export.ts) to lazy dynamic import (`const ExcelJS = (await import("exceljs")).default;`), isolating the `909 KB` chunk (`269vg5ikv1gt3.js`) so it is **not** loaded on public pages or even eagerly on admin tabs until an administrator clicks **Export Excel**.
  - Added `neutralizeFormulaString()` in [lib/admin-excel-export.ts](../../lib/admin-excel-export.ts) to prefix `'` on strings beginning with `=`, `+`, `-`, `@`, `\t`, `\r`. Verified in [lib/__tests__/excel-export.test.ts](../../lib/__tests__/excel-export.test.ts).
- **Exception Approval Status:** **PENDING SECURITY REVIEWER APPROVAL.** Engineering has documented non-exploitability, but per release policy, [seo-ci.yml](../../.github/workflows/seo-ci.yml) enforces `npm audit --omit=dev --audit-level=high` so unresolved high-severity advisories remain visible release blockers until formally approved or patched upstream.

---

## 3. Mobile Performance Root Causes & Optimization Changes

### Root Causes Identified via Lighthouse Diagnostics
1. **Placeholder GA4 Measurement ID Loading Unused Script on Every Page:** `NEXT_PUBLIC_GA_MEASUREMENT_ID=YOUR_GA4_MEASUREMENT_ID` caused [google-analytics.tsx](../../components/seo/google-analytics.tsx) to request `googletagmanager.com/gtag/js?id=YOUR_GA4_MEASUREMENT_ID` on every route (~48KB unused JS + ~93ms CPU), and allowed loading before `hasInitialized` was true.
2. **Hero `opacity: 0` Hydration Gating in `InnerHero.tsx`:** Wrapping `<h1>` and `<p>` in `<FadeInStagger>` / `<FadeInStaggerItem>` kept above-the-fold hero text hidden (`opacity: 0`) until Framer Motion hydrated (~7000ms LCP on `/knowledge/`).
3. **Eager Recharts Hydration on `/goal-calculators/`:** Importing Recharts synchronously on mount blocked mobile main-thread hydration (`1191ms` bootup).

### Optimizations Implemented
- [components/seo/google-analytics.tsx](../../components/seo/google-analytics.tsx): Validated `gaId` against `/^G-[A-Z0-9]+$/i` and enforced `hasInitialized && consentState.preferences.analytics`.
- [components/sections/InnerHero.tsx](../../components/sections/InnerHero.tsx): Removed `<FadeInStagger>` / `<FadeInStaggerItem>` wrappers so hero `<h1>` and description paint immediately in SSR HTML.
- [components/calculators/SipCalculator.tsx](../../components/calculators/SipCalculator.tsx): Deferred mounting `SipCharts` (`AreaChart` + `PieChart`) using `requestIdleCallback` (`timeout: 1500ms`) so calculator inputs, sliders, 4 summary cards, and disclosures paint first.

---

## 4. Before-and-After Performance & Bundle Size Measurements

> **Note:** Laboratory measurements via `scripts/run-lighthouse.mjs` on local `next start -p 3099` (`docs/seo/lighthouse-report.json`). Field CrUX / INP data is unavailable locally; TBT is a lab proxy, not measured INP.

### Mobile Before vs. After (Affected / Priority Pages)

| Page (Runs) | Before Perf (Med) | After Perf (min/med/max) | Before LCP -> After LCP (Med) | Before TBT -> After TBT (Med) | Before JS -> After JS (KB) | JS Exec (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` (5) | `93` | 80 / **92** / 96 | `1924ms` -> **`1768ms`** | `290ms` -> `305ms` | — -> **`289.0 KB`** | `1389ms` |
| `/goal-calculators/` (5) | `62` | 53 / **60** / 65 | `6436ms` -> `6496ms` | `587ms` -> `659ms` | `536 KB` -> **`436.0 KB`** | `4333ms` |
| `/services/investments/indian-investments/` (3) | `68` | 88 / **90** / 90 | `3592ms` -> **`3488ms`** | `841ms` -> **`120ms`** | `381 KB` -> **`284.4 KB`** | `1041ms` |
| `/knowledge/` (3) | `59` | 74 / **75** / 76 | `7059ms` -> `6983ms` | `684ms` -> **`100ms`** | `378 KB` -> **`281.9 KB`** | `1084ms` |
| `/knowledge/power-of-compounding-in-mutual-funds/` (3) | `60` | 75 / **75** / 76 | `6654ms` -> `6774ms` | `685ms` -> **`137ms`** | — -> **`281.9 KB`** | `1052ms` |
| `/contact/` (3) | `70` | 83 / **88** / 89 | `1248ms` -> **`1219ms`** | `1922ms` -> **`481ms`** | `715 KB` -> **`610.8 KB`** | `1704ms` |

### Desktop Results (After Phase 4.2, Standard Desktop Throttling)

| Page (Runs) | Perf (min/med/max) | A11y (Med) | BP (Med) | SEO (Med) | LCP (min/med/max) | CLS (Med) | TBT (Med) | JS Transfer (KB) | JS Exec (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` (5) | 95 / **99** / 100 | `96` | `96` | `100` | 451 / **856** / 995 ms | `0` | `1 ms` | `440.7 KB` | `303 ms` |
| `/goal-calculators/` (5) | 100 / **100** / 100 | `100` | `96` | `100` | 480 / **524** / 536 ms | `0` | `15 ms` | `440.6 KB` | `825 ms` |
| `/services/investments/indian-investments/` (3) | 99 / **99** / 100 | `100` | `96` | `100` | 687 / **847** / 847 ms | `0` | `0 ms` | `440.7 KB` | `248 ms` |
| `/knowledge/` (3) | 93 / **93** / 94 | `94` | `96` | `100` | 1686 / **1694** / 1701 ms | `0` | `0 ms` | `438.2 KB` | `258 ms` |
| `/knowledge/power-of-compounding-in-mutual-funds/` (3) | 97 / **98** / 98 | `98` | `96` | `100` | 1067 / **1076** / 1287 ms | `0.06` | `0 ms` | `438.2 KB` | `221 ms` |
| `/contact/` (3) | 97 / **100** / 100 | `100` | `96` | `100` | 341 / **347** / 1261 ms | `0` | `22 ms` | `762.5 KB` | `392 ms` |

---

## 5. Regression, Accessibility & Crawl Results

- **`npm run lint`:** Exit `0` (`0` errors, `0` warnings).
- **`npm run typecheck`:** Exit `0`.
- **`npm run test`:** Exit `0` — **`155/155` passed** across `6` test files (`94` calculator tests, `19` policy-vault/CSRF tests, `17` life-insurance, `15` BSE STAR, `8` health-insurance, `2` ExcelJS + formula-injection tests).
- **`npm run build`:** Exit `0` (`70/70` static/SSG routes).
- **`npm run seo:check`:** Exit `0` (`0` errors, `0` warnings).
- **`npx playwright test`:** Exit `0` — **`14/14` passed** (`0` failed, `0` skipped) across Desktop & Mobile, including Axe WCAG 2.2 AA checks across all 6 verticals.
- **`node scripts/prod-seo-crawl.mjs`:** Exit `0` — `23/23` sitemap URLs `200`, `6/6` redirects `3xx`, `5/5` unauthenticated `/api/admin/*` routes `401`, `0` errors.

---

## 6. Remaining Engineering & Owner-Controlled Blockers

**Remaining Engineering Blockers:**
- **Mobile LCP/TBT on `/goal-calculators/` (`60`, LCP `6496ms`, TBT `659ms`) and `/knowledge/` (`75`, LCP `6983ms`):** Shared layout hydration (`Navbar`, `MarketTicker`, `ChatbotWidget`, `Motion`) and calculator/article assets still weigh down 4x-throttled mobile runs.
- **`exceljs@4.4.0` High Advisories (`2`):** Non-exploitable at runtime, pending formal security-reviewer sign-off or upstream patch.

**Owner-Controlled Release Checklist (Must Complete Before/At Launch):**
- [ ] Verify `AMFI ARN-322891` and `LTM Ventures India LLP` registration details.
- [ ] Confirm IRDAI authorization & retail/group/motor/travel/specialised-health disclosures.
- [ ] Confirm IFSCA / GIFT City partner channel scope and SIF service authorization.
- [ ] Approve surety bond (EMD / PG / WC) disclosures.
- [ ] Confirm primary canonical hostname (`wealthystep.com` vs `www.wealthystep.com`) and configure Vercel `308` permanent domain redirect.
- [ ] Verify Production Environment Variables (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`, Supabase, Backblaze B2, SMTP, Turnstile).
- [ ] Authorize GitHub commit/push and Vercel production deployment.
- [ ] Post-deploy: Verify Google Search Console, Bing Webmaster Tools, Google Analytics 4, Google Business Profile, submit `/sitemap.xml`, inspect priority URLs, and record keyword ranking baseline.

## 7. Deployment & Rollback Plan
1. **Deploy:** After owner sign-off, commit & push to `main` -> monitor GitHub Actions (`seo-ci.yml`) and Vercel build -> verify `/api/health/`, `/robots.txt`, `/sitemap.xml`, and canonical host `308` redirect.
2. **Rollback:** Use Vercel Dashboard → **Deployments → Instant Rollback** to revert to the previous production deployment within seconds if any regression is observed.
