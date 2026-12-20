# WealthyStep — Local SEO, 90-Day Content Roadmap & Deployment Checklist

## 1. Local SEO Strategy (Hyderabad & Telangana)
- **Canonical NAP:**
  - **Name:** Wealthy Step (LTM Ventures India LLP)
  - **Address:** Pranava Business Park, 7th Floor, Kothaguda, Hyderabad, Telangana 500081
  - **Phone:** +91 90009 29666
  - **Email:** info@wealthystep.com
- **Primary Local Service Areas:** Kothaguda, Kondapur, HITEC City, Madhapur, Gachibowli, Financial District, Kukatpally, Jubilee Hills, Banjara Hills, Secunderabad, Hyderabad, Telangana.
- **Google Business Profile (GBP) Checklist:**
  - Primary Category: *Mutual Fund Distributor* / *Financial Services* (verify exact available category in GBP).
  - Add verified website URL with UTM tracking (`?utm_source=gbp&utm_medium=organic`).
  - Upload real office photos, verify Mon–Fri 10:00–18:00 & Sat 10:00–14:00 hours, publish monthly educational updates, and respond to genuine client reviews without incentivizing reviews.

## 2. 90-Day YMYL Content Roadmap
All articles must cite official sources (AMFI, SEBI, IRDAI, RBI, Income Tax Department) and carry a verified author & review date before publishing.

### Days 1–30: Mutual Fund Foundations
1. **Mutual Funds for Beginners in India** (`/blogs/mutual-funds-for-beginners-india/`) — Informational; links to `/services/investments/mutual-funds/` and `/goal-calculators/`.
2. **Direct vs Regular Mutual Fund Plans: Role of an AMFI Registered Distributor** (`/blogs/direct-vs-regular-mutual-funds/`) — Commercial Investigation; explains distribution support and commission transparency.
3. **ELSS Mutual Funds & Section 80C Basics** (`/blogs/elss-mutual-funds-guide/`) — Informational; cites Income Tax & AMFI rules.

### Days 31–60: Insurance & Protection Literacy
4. **Health Insurance Waiting Periods & Exclusions Explained** (`/knowledge/health-insurance-waiting-periods/`) — Informational; links to `/services/insurance/retail-insurance/`.
5. **Group Health Insurance (GHI) Checklist for Hyderabad Startups & SMEs** (`/blogs/group-health-insurance-hyderabad-businesses/`) — B2B Local; links to `/services/insurance/group-insurance/`.
6. **Term Insurance Claim Settlement & Nominee Best Practices** (`/knowledge/term-insurance-claim-process/`) — Informational; cites IRDAI guidelines.

### Days 61–90: Goal-Based Investing & Local Guides
7. **Retirement Corpus Planning with Inflation & SWP** (`/blogs/retirement-planning-swp-india/`) — Informational; links to `/goal-calculators/`.
8. **Emergency Fund Sizing for Salaried Professionals** (`/knowledge/emergency-fund-planning-india/`) — Informational; links to `/services/investments/mutual-funds/`.
9. **NRI Mutual Fund Investing: NRE vs NRO & FEMA Basics** (`/blogs/nri-mutual-fund-nre-nro-guide/`) — Informational; links to `/nri-services/`.

## 3. GA4, Search Console & Deployment Checklist
- **GA4 Events:** Ensure `generate_lead`, `contact_form_submit`, `whatsapp_click`, `phone_click`, `calculator_complete` never send PII (names, PAN, Aadhaar, mobile, email).
- **Pre-Deploy Verification:**
  - `npm run lint` (address remaining React `set-state-in-effect` warnings/errors when scheduling UI refactor)
  - `npm run typecheck`
  - `npm run test`
  - `npm run seo:check`
  - `npm run build`
- **Post-Deploy Verification:** Confirm `/robots.txt`, `/sitemap.xml`, `/llms.txt`, canonical tags, and 308 redirects on production domain.
