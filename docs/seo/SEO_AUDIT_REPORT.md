# WealthyStep — Enterprise SEO, YMYL, GEO & AEO Audit Report

**Audit Date:** 2026-12-19  
**Target Domain:** `https://www.wealthystep.com` (configurable via `NEXT_PUBLIC_SITE_URL`)  
**Framework:** Next.js 16 (App Router, Turbopack, `trailingSlash: true`)  

## 1. Executive Summary & Readiness Decision

**Status:** **CONDITIONALLY APPROVED — EXTERNAL & COMPLIANCE BLOCKERS REMAIN**

All safe technical SEO, structured data, sitemap, robots, security, and accessibility fixes discovered in the repository have been implemented and verified locally (`npm run build`, `npx tsc --noEmit`, `npx vitest run`, `npm run seo:check`). Production deployment and live Google/Bing/GBP verification remain external dependencies awaiting business-owner authorization.

### Baseline vs. Post-Implementation
| Area | Baseline Finding | Implemented Fix | Status |
| :--- | :--- | :--- | :--- |
| `app/sitemap.ts` | `getPageRoutes("app")` resolved to `app/app` (0 static pages in `sitemap.xml`) and mutated `lastmod` on every request | Fixed to `getPageRoutes()`, excluded redirect/duplicate routes, set stable `STATIC_LAST_MODIFIED` | Fixed |
| `components/seo/json-ld.tsx` | Unverified `sameAs` social URLs, `"Corporation"` on LLP entity, global `SoftwareApplication` | Updated `sameAs` to verified X/YouTube/Instagram, fixed `@type`, scoped `SoftwareApplication` to `/goal-calculators/` | Fixed |
| `app/robots.ts` | Allowed all crawlers but lacked explicit AI search retrieval bot rules & legacy redirect disallows | Added explicit rules for `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot` and disallowed legacy duplicate routes | Fixed |
| `app/goal-calculators/page.tsx` | Nested `<main>` inside layout `<main>` and lacked page-level schema/formula overview | Replaced inner `<main>` with `<div>`, added `SoftwareApplication` + `BreadcrumbList` JSON-LD and methodology/disclosure cards | Fixed |
| `public/llms.txt` | Missing | Added factual entity & canonical URL summary with regulatory notice (no private/admin paths) | Fixed |
| `scripts/seo-check.mjs` | No automated SEO QA script | Added `npm run seo:check`, `npm run typecheck`, `npm run test` | Fixed |

## 2. Prioritized Findings Log

| ID | Severity | Area | File / URL | Evidence & Impact | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| SEO-01 | P0 | Sitemap | `app/sitemap.ts` | `getPageRoutes("app")` checked `<cwd>/app/app`, omitting all static routes from `sitemap.xml` | Fixed |
| SEO-02 | P1 | Structured Data | `components/seo/json-ld.tsx` | `sameAs` pointed to non-matching LinkedIn/Twitter/Instagram handles | Fixed |
| SEO-03 | P1 | Anchor / UX | `app/services/insurance/retail-insurance/page.tsx` | `#specialised-health` target section lacked `id="specialised-health"` | Fixed |
| SEO-04 | P1 | Accessibility | `app/goal-calculators/page.tsx` | Nested `<main>` landmark inside `app/layout.tsx` `<main>` | Fixed |
| SEO-05 | P2 | Social / Links | `components/layout/Footer.tsx`, `CTASection.tsx` | Placeholder `href="#"` LinkedIn link; `"Call Us Now"` linked to `/contact` instead of `tel:+919000929666` | Fixed |
| SEO-06 | P2 | Canonical Host | `lib/seo.ts` | `SITE_CONFIG.siteUrl` defaults to `https://www.wealthystep.com` vs prompt `https://wealthystep.com/` — verify canonical host in Vercel/DNS | External Review |
| YMYL-01 | P1 | Regulatory | Sitewide (`ARN-322891`) | Business owner must independently verify AMFI ARN-322891 validity, IRDAI authorization scope, and author credentials before production | Business Review |

## 3. Complete Public URL Inventory (Indexable Canonical Routes)

| URL | Render | Indexability | Primary Intent | JSON-LD |
| :--- | :--- | :--- | :--- | :--- |
| `/` | Static | Index, Follow | Brand + Hyderabad MFD & Insurance | Global (`Organization`, `WebSite`, `LocalBusiness`, `SiteNavigationElement`, `ItemList`) |
| `/about/` | Static | Index, Follow | Brand trust & ARN credentials | Global |
| `/services/investments/indian-investments/` | Static | Index, Follow | Indian investments hub (MF & SIF) | Global |
| `/services/investments/mutual-funds/` | Static | Index, Follow | Mutual fund schemes & SIP | Global + FAQ |
| `/services/investments/sif/` | Static | Index, Follow | Specialized Investment Funds (SEBI) | Global + FAQ |
| `/services/investments/global-investments/` | Static | Index, Follow | Global & GIFT City IFSC | Global |
| `/services/insurance/retail-insurance/` | Static | Index, Follow | Retail health, life & specialised cover | Global + FAQ |
| `/services/insurance/group-insurance/` | Static | Index, Follow | Corporate GHI, GTL & GPA | Global + FAQ |
| `/services/insurance/general-insurance/` | Static | Index, Follow | Motor & travel insurance | Global + FAQ |
| `/services/insurance/commercial-insurance/` | Static | Index, Follow | EMD, PG & WC commercial cover | Global + FAQ |
| `/goal-calculators/` | Static | Index, Follow | SIP, Lumpsum, SWP, Retirement, Education | Global + `SoftwareApplication` + `BreadcrumbList` |
| `/nri-services/` | Static | Index, Follow | NRI mutual fund coordination | Global |
| `/knowledge/` & `/knowledge/[slug]/` | SSG | Index, Follow | Financial education articles | Global + Article |
| `/blogs/` & `/blogs/[slug]/` | SSG | Index, Follow | Educational blog posts | Global + `BlogPosting` |
| `/contact/` | Static | Index, Follow | Hyderabad office & consultation | Global |
| `/policy-download/` | Static | Index, Follow | Client policy vault OTP portal | Global |
| `/participant-form/` | Static | Index, Follow | Seminar participant intake | Global |
| `/health-insurance-form/`, `/life-insurance-form/`, `/mutual-funds-form/` | Static | Index, Follow | Transactional intake forms | Global |
| `/important-links/`, `/investor-grievance/`, `/privacy-policy/`, `/terms-conditions/`, `/risk-factors/` | Static | Index, Follow | Regulatory & legal disclosures | Global |

## 4. Private & Non-Canonical Routes (Excluded from Sitemap / Disallowed)
- `/admin/**`, `/api/**`, `/admin/login/`: Protected via `requireAdmin` + CSRF checks and disallowed in `robots.ts`.
- `/investments/`, `/insurance/`, `/feedback/`, `/feedback/presentation/`, `/insurance-form/`, `/life-insurance-details/`, `/services/investments/gift-city/`: Redirect/duplicate routes excluded from `sitemap.ts`.

## 5. External & Manual Blockers
1. **Production Deployment Authorization**: Changes are verified locally; push/deploy only when authorized.
2. **AMFI / IRDAI Verification**: Owner to confirm current ARN-322891 renewal status, entity mapping (`LTM Ventures India LLP`), and IRDAI corporate/individual agency registration details.
3. **Canonical Host Alignment**: Confirm whether `wealthystep.com` or `www.wealthystep.com` is the primary canonical host in DNS/Vercel and set `NEXT_PUBLIC_SITE_URL` accordingly.
4. **Google Search Console, Bing Webmaster Tools & GA4**: Submit `sitemap.xml` and verify Search Console / GBP ownership after deployment.
