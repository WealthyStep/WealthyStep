# WEALTHYSTEP — PHASE 5: CONTROLLED PRODUCTION RELEASE, SEARCH ENGINE ACTIVATION & ORGANIC GROWTH PLAN

**Date:** 2026-12-20  
**Target Website:** `https://wealthystep.com/`  
**Release Candidate Baseline:** [FINAL_RELEASE_CANDIDATE_REPORT.md](./FINAL_RELEASE_CANDIDATE_REPORT.md)  
**Current Execution Stage:** **PAUSED AT AUTHORIZATION GATE** — No commits, pushes, production deployments, DNS/Vercel edits, or external account modifications have been executed.

---

## 1. Release & Approval Status Summary

| Gate / Workstream | Current Status | Notes |
| :--- | :--- | :--- |
| **Release Authorization Gate** | **PENDING OWNER AUTHORIZATION** | Awaiting explicit sign-off on security exception, regulatory disclosures, canonical hostname, env vars, and Git/Vercel push. |
| **Security Approval Status** | **PENDING SECURITY REVIEWER** | `0` critical advisories; `2` high (`exceljs@4.4.0`, `unzipper`) & `6` moderate remain in `exceljs@4.4.0`. CI enforces `npm audit --omit=dev --audit-level=high`. |
| **Regulatory / YMYL Approval** | **PENDING COMPLIANCE/OWNER** | Requires owner sign-off on AMFI (`ARN-322891`), `LTM Ventures India LLP`, SIF, IRDAI, IFSCA/GIFT City, surety bonds, and specialised health cover. |
| **Canonical Hostname Verification** | **PENDING VERCEL 308 SETUP** | Recommended primary: `https://wealthystep.com/`. Live apex & `www` currently both return `200`; requires Vercel Domains `308` redirect + `NEXT_PUBLIC_SITE_URL=https://wealthystep.com`. |
| **Production Deployment Status** | **NOT DEPLOYED (LOCAL RC READY)** | Local build `70/70`, `155/155` unit tests, `14/14` Playwright + Axe, `0` lint/TS/SEO QA errors. |
| **Live Production Validation** | **NOT EXECUTED** | Scheduled immediately after authorized Vercel deployment. |
| **Google Search Console** | **NOT ACTIVATED (OWNER ACCESS)** | Instructions & inspection targets prepared below. |
| **Bing Webmaster Tools** | **NOT ACTIVATED (OWNER ACCESS)** | Instructions & sitemap submission steps prepared below. |
| **Google Business Profile** | **NOT ACTIVATED (OWNER ACCESS)** | Hyderabad verification & optimization checklist prepared below. |
| **GA4 & Consent Analytics** | **PENDING `NEXT_PUBLIC_GA_MEASUREMENT_ID`** | Consent-gated implementation verified in [google-analytics.tsx](../../components/seo/google-analytics.tsx); placeholder IDs are safely ignored. |

---

## 2. Security Release Approval Gate

- **Verified Production Audit (`npm audit --omit=dev`):** `0` critical, `2` high (`exceljs`, `unzipper`), `6` moderate (`archiver`, `archiver-utils`, `glob`, `rimraf`, `uuid`, `zip-stream`).
- **CI Policy:** [.github/workflows/seo-ci.yml](../../.github/workflows/seo-ci.yml) runs `npm audit --omit=dev --audit-level=high` and is **not** weakened or globally bypassed.
- **Required Decision Before Release:**
  1. Either a qualified security reviewer formally approves the narrowly scoped exception below, **or**
  2. Replace `exceljs` in a follow-up PR if zero high-severity advisories are required by policy.

| Field | Proposed Narrowly Scoped Exception (Requires Reviewer Sign-Off) |
| :--- | :--- |
| **Advisory Identifiers** | `GHSA-2756-j7rr-9464` (`unzipper <=0.12.4`, High); transitive `exceljs >=0.3.1` (High); `GHSA-c6wh-w8c3-cv3g` (`glob`), `GHSA-w5hq-g745-h8pq` (`uuid`) |
| **Package & Version** | `exceljs@4.4.0` (direct dependency) |
| **Dependency Path** | `wealthystep` -> `exceljs@4.4.0` -> `unzipper`, `archiver`, `uuid` |
| **Risk Assessment** | Low runtime risk: `lib/admin-excel-export.ts` only calls `workbook.xlsx.writeBuffer()` in authenticated admin browsers; zip extraction (`unzipper`) and filesystem globs are never invoked, and formula injection is neutralized (`'` prefix). |
| **Mitigation** | Lazy dynamic `import("exceljs")` (`909 KB` chunk excluded from public bundles), admin-only route gating, formula-injection sanitization, regression tests in `lib/__tests__/excel-export.test.ts`. |
| **Reviewer / Status** | **UNAPPROVED — Pending Security Reviewer Sign-Off** |
| **Review / Expiration Date** | `2027-03-01` (if approved) |

---

## 3. Financial Regulatory & YMYL Approval Checklist

Owner / compliance must explicitly verify each item before live launch; withhold or remove any unverified claim:

- [ ] **AMFI Registration:** Confirm `ARN-322891` active status and validity period for **LTM Ventures India LLP**.
- [ ] **Mutual Fund Distribution Scope:** Confirm regular-plan & commission disclosures and absence of prohibited advisory/guaranteed-return claims.
- [ ] **Specialised Investment Funds (SIF):** Confirm distribution scope, eligibility thresholds, and SEBI framework wording on `/services/investments/sif/`.
- [ ] **IRDAI & Insurance Disclosures:** Confirm insurance distribution authorization and insurer-underwriting disclaimers across Retail, Group, Motor & Travel pages.
- [ ] **IFSCA & GIFT City Scope:** Confirm channel/partner arrangement disclosures on `/services/investments/global-investments/` (*"coordinates distribution via sanctioned IFSC channels; does not operate directly as an IFSC entity"*).
- [ ] **Commercial Insurance (EMD / PG / WC):** Confirm surety-bond vs. bank-guarantee distinctions and underwriting disclosures on `/services/insurance/commercial-insurance/`.
- [ ] **Specialised Health Cover:** Confirm pre-existing and chronic condition waiting-period, underwriting, and non-guaranteed acceptance disclosures on `/services/insurance/retail-insurance/#specialised-health`.
- [ ] **Mandatory Disclosures Accessible:** Risk factors (`/risk-factors/`), Investor Grievance (`/investor-grievance/`), Privacy Policy (`/privacy-policy/`), Terms (`/terms-conditions/`), Important Links (`/important-links/`).

---

## 4. Canonical Production Domain & Environment Variables

- **Recommended Primary Canonical Hostname:** `https://wealthystep.com/`
- **Vercel Domains Configuration:**
  1. Set `wealthystep.com` as Primary Production Domain.
  2. Configure `www.wealthystep.com` -> `308 Permanent Redirect` to `https://wealthystep.com` (preserving path & query string).
- **Production Environment Variables (Vercel Project Settings — never commit to Git):**
  - `NEXT_PUBLIC_SITE_URL=https://wealthystep.com`
  - `NEXT_PUBLIC_GA_MEASUREMENT_ID=<OWNER_PROVIDED_GA4_ID>` (must match `G-XXXXXXXXXX`; placeholder values are ignored)
  - Verify Supabase (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`), Backblaze B2, SMTP, Admin Auth, and Cloudflare Turnstile keys are populated in Production.

---

## 5. Git Release Preparation & Pre-Deployment Checks

- **Working Tree Verification (`git status --short`):**
  - `52` tracked files modified + new files in `.github/workflows/seo-ci.yml`, `app/*/layout.tsx`, `components/calculators/SipCharts.tsx`, `e2e/`, `lib/__tests__/excel-export.test.ts`, `playwright.config.ts`, `public/llms.txt`, `scripts/`, `docs/seo/`.
  - Confirmed **zero** `.env*` secrets, **zero** customer data, **zero** browser binaries, and **zero** debugging files in the release tree.
- **Proposed Commit Message (after authorization):**
  ```text
  feat(seo,security,perf): finalize Phase 1-4.2 SEO, accessibility, ExcelJS isolation & mobile perf release candidate
  ```
- **Verified Pre-Deployment Results (Phase 4.2 Local RC):**
  - `npm run lint`: Exit `0` (`0` errors, `0` warnings)
  - `npm run typecheck`: Exit `0`
  - `npm run test`: Exit `0` (`155/155` passed: `94` calculator, `19` policy-vault/CSRF, `40` form validations, `2` ExcelJS + formula-injection)
  - `npm run build`: Exit `0` (`70/70` routes)
  - `npm run seo:check`: Exit `0` (`0` errors, `0` warnings)
  - `npx playwright test`: Exit `0` (`14/14` passed, Axe WCAG 2.2 AA across all 6 verticals)
  - `node scripts/prod-seo-crawl.mjs`: Exit `0` (`23/23` sitemap URLs `200`, `6/6` redirects `3xx`, `5/5` admin APIs `401`, `0` errors)

---

## 6. Controlled Deployment & Live Production Verification Runbook (Post-Authorization)

1. **Deploy:** Commit & push to `main` -> verify GitHub Actions (`seo-ci.yml`) and Vercel production build -> record Vercel Deployment ID.
2. **Live Verification Checklist:**
   - `curl -sI https://www.wealthystep.com/` -> verify `308` to `https://wealthystep.com/` with HTTPS.
   - Verify `https://wealthystep.com/robots.txt`, `/sitemap.xml`, `/llms.txt`, and all `23` sitemap URLs return `200` with `https://wealthystep.com` canonicals & JSON-LD.
   - Verify legacy redirects (`/investments/`, `/insurance/`, `/insurance-form/`, `/life-insurance-details/`, `/feedback/`, `/feedback/presentation/`, `/services/investments/gift-city/`).
   - Verify interactive calculators, mobile navigation, enquiry form validation, unauthenticated `/api/admin/*` (`401`), consent-gated GA4 firing, and live mobile/desktop Lighthouse audits.
3. **Rollback Plan:** In Vercel Dashboard → **Deployments → Instant Rollback** to the prior production deployment if any critical issue occurs.

---

## 7. Search Engine, Local SEO & GA4 Activation Playbooks

- **Google Search Console (`wealthystep.com` Domain Property):**
  1. Verify DNS TXT record for `wealthystep.com`.
  2. Submit `https://wealthystep.com/sitemap.xml`.
  3. Inspect and request indexing **only** for approved canonical public pages (`/`, 6 vertical pages, `/goal-calculators/`, `/knowledge/`, `/contact/`, `/about/`). Never request indexing for `/admin/*`, `/api/*`, or redirected legacy URLs.
  4. Monitor Page Indexing, Core Web Vitals, Manual Actions, and Security Issues weekly.
- **Bing Webmaster Tools:**
  1. Import from GSC or verify DNS/meta tag.
  2. Submit `https://wealthystep.com/sitemap.xml` and inspect priority service URLs.
- **Google Business Profile (Hyderabad, Telangana):**
  1. Confirm exact legal/brand name (no keyword stuffing), verified Hyderabad office address, phone, `https://wealthystep.com/`, and hours.
  2. Add verified services across all 6 verticals, genuine office photos, and a legitimate client review request + compliant response workflow.
- **GA4 Privacy-Safe Event Measurement (No PII):**
  - Track `generate_lead`, `service_view`, `whatsapp_click`, `phone_click`, `email_click`, `enquiry_form_start`, `enquiry_form_submit`, and `calculator_complete` with service-category parameters (`investment`, `retail_insurance`, `group_insurance`, `motor_travel`, `commercial_insurance`, `specialised_health`, `global_investment`).
  - **Never** transmit names, emails, phones, PAN, Aadhaar, income, or medical details to GA4.

---

## 8. Priority 6-Vertical Keyword Baseline (Pending Live GSC Data)

*(All impressions, clicks, CTR, and average positions are marked `Pending GSC Baseline` — zero fabricated metrics.)*

| Vertical | Target Keyword | Target URL | Intent | Geo | GSC Baseline |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **V1: Global** | `GIFT City investments` / `GIFT City investment services` | `/services/investments/global-investments/` | Commercial | Hyderabad / India | Pending GSC |
| **V1: Global** | `Global investment opportunities` / `GIFT City investments Hyderabad` | `/services/investments/global-investments/` | Commercial / Local | Hyderabad | Pending GSC |
| **V2: Indian** | `Mutual fund distributor Hyderabad` / `AMFI registered mutual fund distributor Hyderabad` | `/services/investments/mutual-funds/` | Transactional / Local | Hyderabad | Pending GSC |
| **V2: Indian** | `SIP investments Hyderabad` | `/services/investments/mutual-funds/` | Commercial / Local | Hyderabad | Pending GSC |
| **V2: Indian** | `Specialised Investment Funds India` / `SIF investments Hyderabad` | `/services/investments/sif/` | Informational / Commercial | India / Hyderabad | Pending GSC |
| **V3: Group & Retail** | `Health insurance Hyderabad` / `Life insurance Hyderabad` | `/services/insurance/retail-insurance/` | Commercial / Local | Hyderabad | Pending GSC |
| **V3: Group & Retail** | `Group health insurance Hyderabad` / `Corporate health insurance Hyderabad` / `Employee health insurance` | `/services/insurance/group-insurance/` | B2B Commercial | Hyderabad | Pending GSC |
| **V4: Motor & Travel** | `Car insurance Hyderabad` / `Two-wheeler insurance Hyderabad` / `Motor insurance Hyderabad` | `/services/insurance/general-insurance/` | Commercial / Local | Hyderabad | Pending GSC |
| **V4: Motor & Travel** | `Travel insurance Hyderabad` / `International travel insurance` | `/services/insurance/general-insurance/` | Commercial / Local | Hyderabad | Pending GSC |
| **V5: Commercial** | `Commercial insurance Hyderabad` / `Commercial insurance for contractors` | `/services/insurance/commercial-insurance/` | B2B Commercial | Hyderabad | Pending GSC |
| **V5: Commercial** | `EMD surety bond` / `Performance guarantee insurance` / `Workers compensation insurance` | `/services/insurance/commercial-insurance/` | B2B Procurement | India / Hyderabad | Pending GSC |
| **V6: Specialised Health** | `Health insurance for pre-existing conditions` / `Health insurance for chronic conditions` / `waiting periods` | `/services/insurance/retail-insurance/#specialised-health` | Informational / Commercial | India / Hyderabad | Pending GSC |
| **Education & Tools** | `SIP calculators` / `Retirement calculators` / `Investment calculators` | `/goal-calculators/` | Utility / Informational | India | Pending GSC |
| **Education** | `Wealth creation` / `Personal finance` / `Financial planning education` | `/knowledge/` | Informational | India | Pending GSC |

---

## 9. First 30-Day Organic Growth Content Roadmap

*(Every article requires human compliance review before publishing; no unreviewed AI-generated financial content.)*

| Week | Vertical | Target Keyword | Proposed Title | Target URL | Official Sources & Compliance |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | V2: Indian | `AMFI registered mutual fund distributor Hyderabad` | *How to Evaluate an AMFI-Registered Mutual Fund Distributor in Hyderabad* | `/knowledge/choose-mutual-fund-distributor-hyderabad/` | AMFI ARN lookup, SEBI distributor guidelines; no "best/#1" claims |
| **1** | V5: Commercial | `EMD surety bond` | *EMD Surety Bonds vs. Bank Guarantees for Tender Contractors in India* | `/knowledge/emd-surety-bond-vs-bank-guarantee/` | IRDAI Surety Insurance Guidelines; clarify non-interchangeability |
| **2** | V6: Specialised Health | `Health insurance waiting periods` | *Pre-Existing & Chronic Condition Waiting Periods in Indian Health Insurance* | `/knowledge/pre-existing-disease-waiting-periods/` | IRDAI Health Insurance Regulations; disclose underwriting & exclusions |
| **2** | V1: Global | `GIFT City investments` | *Understanding GIFT City IFSC Investment Routes for Resident Indians & NRIs* | `/knowledge/gift-city-ifsc-investment-guide/` | IFSCA regulations, RBI LRS rules; clarify channel role |
| **3** | V3: Group & Retail | `Group health insurance Hyderabad` | *Group Health Insurance Checklist for Hyderabad SMEs & Startups* | `/knowledge/group-health-insurance-hyderabad-smes/` | IRDAI group policy norms; link to `/services/insurance/group-insurance/` |
| **3** | V2: Indian | `Specialised Investment Funds India` | *Specialised Investment Funds (SIF) vs. Traditional Mutual Funds* | `/knowledge/sif-vs-mutual-funds-india/` | SEBI SIF framework; verify minimum threshold & risk disclosures |
| **4** | V4: Motor & Travel | `International travel insurance` | *International Travel Insurance Coverage & Claims Checklist from India* | `/knowledge/international-travel-insurance-checklist/` | Insurer policy wordings; link to `/services/insurance/general-insurance/` |
| **4** | Tools | `Retirement calculators` | *Planning Long-Term Retirement Corpus Goals with SIP & Inflation Modeling* | `/knowledge/retirement-corpus-sip-inflation-guide/` | Link to `/goal-calculators/`; include illustrative-only disclaimer |

---

## 10. Authority Building, AI Search Monitoring & Post-Launch Backlog

- **Legitimate Authority Building:** Verify listings on AMFI/industry directories, Hyderabad business chambers/associations, partner portals, investor-awareness workshops (`/participant-form/`), and linkable calculator/guide assets. Zero paid backlinks, PBNs, or fake reviews.
- **AI Search Visibility Monitoring (Monthly):** Test Google AI Overviews, ChatGPT Search, Gemini, Perplexity, and Microsoft Copilot for accurate brand identity (*WealthyStep / LTM Ventures India LLP, ARN-322891, Hyderabad*), all 6 verticals, and canonical citations; record date & exact prompt outputs.
- **Post-Launch Performance Backlog (Preserving Current RC):**
  1. Defer non-critical root layout client hydration (`MarketTicker`, `ChatbotWidget`) to reduce mobile TBT on `/goal-calculators/` (`659ms`) and `/contact/` (`481ms`).
  2. Convert `ArticleCard` `<img>` tags to `next/image` and optimize hero/article images to improve mobile LCP on `/knowledge/` (`6983ms`) and `/knowledge/[slug]/` (`6774ms`).
  3. Prioritize based on real-user CrUX / field Core Web Vitals once live traffic accumulates.

---

## 11. Organic Growth Monitoring Dashboard Templates

**Weekly Check:** GSC Indexed Pages (`23+` target), Crawl Errors, Sitemap Status, Top 10 Query Clicks/Impressions, GA4 `generate_lead` by vertical, GBP Calls/Direction Requests, Core Web Vitals regressions.  
**Monthly Review:** MoM Organic Clicks & CTR per vertical, B2B vs. B2C enquiry split, Top Converting Landing Pages, AI Search citation accuracy log, and 30-day content calendar velocity.
