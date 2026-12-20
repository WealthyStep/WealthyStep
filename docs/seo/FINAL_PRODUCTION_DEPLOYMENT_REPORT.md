# WEALTHYSTEP — FINAL PRODUCTION DEPLOYMENT REPORT

**Date:** 2026-12-20  
**Website:** `https://wealthystep.com/`  
**Release Branch:** `release/seo-production-rc` (pushed to `origin`)  
**Head Commit:** `150d42a760247ada68b98f5a6e590ef32399407e` (preceded by `c7de26ce5c9a514cfd034ad837b8e180f580b3ee`: `feat(seo): finalize WealthyStep enterprise SEO and production release candidate`)  
**Main Branch Status:** **Unchanged / Not Merged** (held at release gate per authorization policy).

---

## 1. Deployment & Gate Status Summary

| Gate / Workstream | Status | Details |
| :--- | :--- | :--- |
| **GitHub Release Branch** | **COMPLETED** | Created `release/seo-production-rc`, committed 79 approved files with zero secrets/customer data, and pushed to `origin`. |
| **GitHub Actions CI** | **FAILED (Investigate Linux `npm ci`)** | Run [`50613118148`](https://github.com/WealthyStep/WealthyStep/actions/runs/50613118148) failed at `Install dependencies` on `ubuntu-latest` (`npm ci` exited `0` locally on Windows, indicating a likely Windows-vs-Linux optional dependency mismatch in `package-lock.json`). |
| **Security Release Gate** | **BLOCKED (Pending Formal Approval)** | `0` critical advisories; `2` high (`exceljs@4.4.0`, `unzipper <=0.12.4`) & `6` moderate remain. CI gate `npm audit --omit=dev --audit-level=high` is active and not bypassed. |
| **Regulatory Approval** | **BLOCKED (Pending Client Confirmation)** | Requires client confirmation for `AMFI ARN-322891`, `LTM Ventures India LLP`, Mutual Funds, SIF, IRDAI, IFSCA/GIFT City, EMD, PG, WC, and Specialised Health Cover. |
| **Vercel Preview Deployment** | **NOT VERIFIED LOCALLY** | `vercel` CLI is not installed in this environment; check Vercel Dashboard for the auto-generated preview deployment on `release/seo-production-rc`. |
| **Vercel Production Deployment** | **HELD AT GATE** | Merge to `main` and production deployment withheld until CI passes, security gate is satisfied, and regulatory approvals are confirmed. |

---

## 2. Git Commit, Branch & CI Results

- **Branch:** `release/seo-production-rc` → `https://github.com/WealthyStep/WealthyStep/tree/release/seo-production-rc`
- **Commits:**
  1. `c7de26c`: `feat(seo): finalize WealthyStep enterprise SEO and production release candidate`
  2. `150d42a`: `ci: use Node 22 to match Next 16 and Lighthouse 13 engine requirements`
- **GitHub Actions Runs:**
  - Run [`50612958158`](https://github.com/WealthyStep/WealthyStep/actions/runs/50612958158) (`c7de26c`): Failed at `Install dependencies` (Node 20 vs `lighthouse@13.9.1` requiring `>=22.19`).
  - Run [`50613118148`](https://github.com/WealthyStep/WealthyStep/actions/runs/50613118148) (`150d42a`): Failed at `Install dependencies` on `ubuntu-latest` (Node 22). Locally on Windows, `npm ci` exited `0` (installed `841` packages). The owner should open the job log for run `50613118148` in GitHub Actions to inspect the exact `npm ci` error on Linux (if `package-lock.json` dropped a Linux optional package during Windows `npm audit fix`, regenerating `package-lock.json` or running `npm install --package-lock-only` on Linux/WSL will resolve it).
- **Local Verification Results on Release Candidate:**
  - `npm ci`: Exit `0`
  - `npm run lint`: Exit `0` (`0` errors, `0` warnings)
  - `npm run typecheck`: Exit `0`
  - `npm run test`: Exit `0` (`155/155` passed)
  - `npm run build`: Exit `0` (`70/70` routes)
  - `npm run seo:check`: Exit `0` (`0` errors, `0` warnings)
  - `npx playwright test`: Exit `0` (`14/14` passed, Axe WCAG 2.2 AA across all 6 verticals)
  - `node scripts/prod-seo-crawl.mjs`: Exit `0` (`23/23` sitemap URLs `200`, `6/6` redirects `3xx`, `5/5` admin APIs `401`)

---

## 3. Security & Regulatory Approval Status

### Security Release Gate (Unresolved High Advisories)
- `exceljs@4.4.0` (High, direct dependency in `lib/admin-excel-export.ts`)
- `unzipper <=0.12.4` (High, `GHSA-2756-j7rr-9464`, transitive via `exceljs@4.4.0`)
- **Required Action:** Either formally approve a narrowly scoped exception (with reviewer name, approval date, and review date) or replace `exceljs` before merging to `main`. Note that `npm audit --omit=dev --audit-level=high` in `.github/workflows/seo-ci.yml` will continue to fail CI until resolved or explicitly excepted.

### Regulatory Confirmation Checklist (Pending Client Sign-Off)
- [ ] `AMFI ARN-322891` and `LTM Ventures India LLP` entity mapping
- [ ] Mutual Funds & SIF distribution scope and SEBI framework disclosures
- [ ] IRDAI insurance authorization & insurer underwriting disclaimers
- [ ] IFSCA & GIFT City partner channel arrangements
- [ ] Commercial Insurance: EMD, Performance Guarantee (PG), Workers' Compensation (WC)
- [ ] Specialised Health Cover: pre-existing and chronic condition waiting-period & underwriting disclosures

---

## 4. Preview & Production Deployment URLs & Canonical Verification

- **Preview Deployment URL:** Check **Vercel Dashboard → WealthyStep → Deployments** for branch `release/seo-production-rc` (protect with Vercel Authentication / Deployment Protection so preview is not publicly indexed).
- **Production Deployment URL:** **Not deployed yet** (target: `https://wealthystep.com/`).
- **Canonical Domain Verification (To Execute Post-Deploy):**
  - Confirm `www.wealthystep.com` → `308 Permanent Redirect` → `https://wealthystep.com/` (preserving paths & query strings).
  - Verify `https://wealthystep.com/`, `/robots.txt`, `/sitemap.xml`, `/llms.txt`, all 6 verticals, all 23 sitemap URLs, and all 7 legacy URLs.

---

## 5. Remaining Manual Actions & Rollback Instructions

### Remaining Manual Actions
1. **Inspect GitHub Actions Run [`50613118148`](https://github.com/WealthyStep/WealthyStep/actions/runs/50613118148)** to view the exact `Install dependencies` error on `ubuntu-latest`.
2. **Verify Vercel Preview Deployment** for `release/seo-production-rc` (protected from indexing) across all 6 verticals, calculators, enquiry forms (test data), and admin auth.
3. **Complete Security & Regulatory Sign-Offs** listed in Section 3.
4. **Configure Vercel Production Settings:** `NEXT_PUBLIC_SITE_URL=https://wealthystep.com`, leave `NEXT_PUBLIC_GA_MEASUREMENT_ID` unset until real ID is ready, and set `www.wealthystep.com` → `308` → `wealthystep.com`.
5. **Merge & Deploy to Production** once all gates pass, then activate **Google Search Console** (`https://wealthystep.com/sitemap.xml`), **Bing Webmaster Tools**, **Google Business Profile (Hyderabad)**, and **GA4**.

### Rollback Instructions
If any critical regression occurs after production deployment:
1. Open **Vercel Dashboard → WealthyStep → Deployments**.
2. Locate the previous stable Production deployment and select **⋯ → Instant Rollback**.
3. Verify `https://wealthystep.com/` and `/api/health/` return `HTTP 200`.
