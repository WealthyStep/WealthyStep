# WealthyStep — Phase 2 Advanced SEO, Topical Authority, Local Search, GEO, AEO & Lead Generation Report

**Audit Date:** 2026-12-19  
**Website:** `https://www.wealthystep.com` (Prompt target: `https://wealthystep.com/`)  
**Final Verdict:** **CONDITIONALLY APPROVED — BLOCKERS REMAIN**

---

## 1. Phase 1 Regression Classification

| Area | Classification | Evidence |
| :--- | :--- | :--- |
| Canonical URL normalization & `ROUTES_SEO` | **VERIFIED AND WORKING** | `lib/seo.ts`, `npm run seo:check` (0 errors) |
| Dynamic `sitemap.xml` (`app/sitemap.ts`) | **VERIFIED AND WORKING** | `getPageRoutes()` + stable `STATIC_LAST_MODIFIED` + excluded redirect/duplicate routes |
| `robots.txt` (`app/robots.ts`) | **VERIFIED AND WORKING** | Allows search & AI retrieval bots (`OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`); disallows `/admin/`, `/api/`, legacy routes |
| `public/llms.txt` | **VERIFIED AND WORKING** | Factual entity summary, ARN-322891, Hyderabad NAP, canonical URLs, zero private paths |
| Global & Service JSON-LD (`components/seo/json-ld.tsx`) | **VERIFIED AND WORKING** (Enhanced in Phase 2) | Added `getServiceSchema` + `BreadcrumbList` across all 8 service pages + `FAQPage` in `ServiceFaq.tsx` + fixed `getArticleSchema` `basePath` |
| Homepage semantic clarity & `#specialised-health` anchor | **VERIFIED AND WORKING** (Enhanced in Phase 2) | Updated `ROUTES_SEO.home.title`, `HeroSection.tsx` Hyderabad/6-vertical copy, and `id="specialised-health"` |
| Security & Form Validation (`lib/request-security.ts`, `lib/b2.ts`) | **VERIFIED AND WORKING** | Turnstile IP spoofing blocked, B2 file validation enforced, CSRF & OTP hardening verified |
| Automated SEO QA (`npm run seo:check`) | **VERIFIED AND WORKING** | Extended to enforce 6-vertical `Service` JSON-LD, `FAQPage` JSON-LD, and YMYL forbidden-claim checks |
| ESLint React hook rules (`npm run lint`) | **PARTIALLY IMPLEMENTED** | Legacy `react-hooks/set-state-in-effect` warnings/errors remain in client form pages (`health-insurance-form`, `life-insurance-form`, etc.) |
| AMFI ARN-322891 / IRDAI / IFSCA Partner Verification | **REQUIRES BUSINESS APPROVAL** | Credentials and partner entity arrangements must be independently verified by business owner |
| Canonical Host (`wealthystep.com` vs `www.wealthystep.com`) | **REQUIRES EXTERNAL ACCOUNT ACCESS** | Align DNS/Vercel primary domain and `NEXT_PUBLIC_SITE_URL` |
| Google Search Console, GA4, Bing Webmaster, GBP | **REQUIRES EXTERNAL ACCOUNT ACCESS** | External account login required to submit `sitemap.xml`, verify GBP, and confirm live Lighthouse field metrics |

---

## 2. Six-Vertical Business Service Inventory & Keyword Matrix

| Vertical | Service / Product | Canonical URL | Search Intent | Primary Keyword | Enquiry CTA |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **01: Global Investments** | Global Investments & GIFT City IFSC | `/services/investments/global-investments/` | Commercial Investigation / Informational | GIFT City investments | `/contact/` |
| **02: Indian Investments** | Indian Investments Hub | `/services/investments/indian-investments/` | Commercial Investigation | Mutual fund distributor Hyderabad | `/contact/` |
| **02: Indian Investments** | Mutual Funds & SIP | `/services/investments/mutual-funds/` | Commercial / Transactional | SIP investment Hyderabad | `/mutual-funds-form/` |
| **02: Indian Investments** | Specialized Investment Funds (SIF) | `/services/investments/sif/` | Informational / Commercial | Specialised Investment Funds India | `/contact/` |
| **03: Group & Retail Insurance** | Retail Health & Term Life | `/services/insurance/retail-insurance/` | Commercial / Local | Health insurance Hyderabad | `/health-insurance-form/`, `/life-insurance-form/` |
| **03: Group & Retail Insurance** | Corporate Group Cover (GHI, GTL, GPA) | `/services/insurance/group-insurance/` | B2B Commercial / Local | Group health insurance Hyderabad | `/contact/` |
| **04: Motor & Travel Insurance** | Car, Two-Wheeler & Travel | `/services/insurance/general-insurance/` | Commercial / Local | Motor & travel insurance Hyderabad | `/contact/` |
| **05: Commercial Insurance** | EMD, Performance Guarantee & WC | `/services/insurance/commercial-insurance/` | B2B Procurement | EMD surety bond & commercial insurance Hyderabad | `/contact/` |
| **06: Specialised Health Cover** | Pre-Existing & Chronic Condition Cover | `/services/insurance/retail-insurance/#specialised-health` | Product Eligibility / Problem-Solving | Health insurance for pre-existing diseases | `/health-insurance-form/` |
| **Supporting Tools** | SIP, Step-Up, Lumpsum, SWP, Retirement, Education | `/goal-calculators/` | Transactional Tool | SIP calculator | `/contact/` |

---

## 3. Specialized Growth & Compliance Strategies

- **Local SEO (Hyderabad & Telangana):** Canonical NAP (`Pranava Business Park, 7th Floor, Kothaguda, Hyderabad, Telangana 500081`, `+91 90009 29666`, `info@wealthystep.com`) aligned across Footer, Contact page, `LocalBusiness` JSON-LD, and `llms.txt`. Service area targets Kothaguda, Kondapur, HITEC City, Madhapur, Gachibowli, Financial District, Jubilee Hills, Banjara Hills, Kukatpally, and Secunderabad without doorway pages.
- **B2B Commercial Insurance:** Targets construction/EPC contractors, startups, and SMEs for EMD, Performance Guarantees, Workers' Compensation, and Group Health (GHI). Explicitly distinguishes **Insurance Surety Bonds** from **Bank Guarantees** on `/services/insurance/commercial-insurance/`.
- **Global & GIFT City IFSC:** Clearly states Wealthy Step coordinates distribution through sanctioned channels and does not operate directly as an IFSC entity; resident investments remain subject to RBI LRS rules.
- **Specialised Health Cover:** Never implies guaranteed acceptance or immediate coverage; explicitly notes insurer medical underwriting and waiting periods.

---

## 4. 180-Day Topical Authority Content Roadmap (Summary)
- **Days 1–60 (Foundations & Protection):** Mutual Funds for Beginners, Direct vs Regular Plans (Role of AMFI Distributor), ELSS & Section 80C, Health Insurance Waiting Periods, Corporate GHI for Hyderabad SMEs.
- **Days 61–120 (B2B, Motor/Travel & Specialised Health):** What is EMD & Surety Bond vs Bank Guarantee, Workers' Compensation Explained, Comprehensive vs Third-Party Motor Insurance, Health Cover Underwriting for Chronic Conditions.
- **Days 121–180 (Global, SIF & Retirement):** What is GIFT City IFSC & LRS Basics, SIF vs Traditional Mutual Funds, Retirement SWP & Inflation Planning, NRI NRE/NRO Mutual Fund Guide.
*(Every article requires human compliance review and official AMFI/SEBI/IRDAI/IFSCA/RBI citations prior to publication.)*

---

## 5. Readiness Assessment by Domain

| Domain | Status | Evidence / Notes |
| :--- | :--- | :--- |
| Technical SEO, Metadata, Canonical, Sitemap, Robots | **Ready** | Verified via `npm run build` (70/70 routes) & `npm run seo:check` (0 errors) |
| Structured Data Knowledge Graph (`Organization`, `LocalBusiness`, `Service`, `FAQPage`, `BlogPosting`) | **Ready** | All 8 service pages + calculators + blogs/knowledge articles emit linked JSON-LD |
| Financial Calculators | **Ready** | 94/94 math tests passing in `lib/finance-math.test.ts` + illustrative disclosures |
| GEO / AEO (`llms.txt` + AI retrieval bots) | **Ready** | `public/llms.txt` & `robots.ts` configured without exposing private routes |
| YMYL Compliance & External Accounts | **Pending Owner Action** | Verify ARN-322891/IRDAI scope, canonical host (`wealthystep.com` vs `www`), deploy, and submit to GSC/Bing/GBP |
