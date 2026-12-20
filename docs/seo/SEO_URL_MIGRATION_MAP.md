# WealthyStep — Legacy URL Migration Map & Redirect Policy

All permanent redirects (`301`/`308`) are configured in `next.config.ts` (`redirects()`), ensuring legacy WordPress and older Next.js URLs resolve directly to canonical trailing-slash destinations without redirecting everything to `/`.

## 1. Legacy WordPress & App URL Migration Map

| Legacy URL | Action | Canonical Destination | Source |
| :--- | :--- | :--- | :--- |
| `/about-us` | 308 Permanent | `/about/` | `next.config.ts` |
| `/contact-us` | 308 Permanent | `/contact/` | `next.config.ts` |
| `/investments` | 308 Permanent | `/services/investments/indian-investments/` | `next.config.ts` |
| `/services/investments/indian_investments` | 308 Permanent | `/services/investments/indian-investments/` | `next.config.ts` |
| `/services/investments/gift-city` | App Redirect | `/services/investments/global-investments/` | `app/services/investments/gift-city/page.tsx` |
| `/insurance`, `/insurance-services` | 308 Permanent | `/services/insurance/group-insurance/` | `next.config.ts` |
| `/services`, `/our-services` | 308 Permanent | `/services/investments/indian-investments/` | `next.config.ts` |
| `/mutual-funds` | 308 Permanent | `/services/investments/mutual-funds/` | `next.config.ts` |
| `/nri`, `/nri-investment` | 308 Permanent | `/nri-services/` | `next.config.ts` |
| `/calculators` | 308 Permanent | `/goal-calculators/` | `next.config.ts` |
| `/blog`, `/category/:path*`, `/tag/:path*` | 308 Permanent | `/blogs/` | `next.config.ts` |
| `/privacy` | 308 Permanent | `/privacy-policy/` | `next.config.ts` |
| `/terms` | 308 Permanent | `/terms-conditions/` | `next.config.ts` |
| `/feedback`, `/program-feedback`, `/program-registration` | 308 Permanent | `/participant-form/` | `next.config.ts` |
| `/feedback/presentation` | 308 Permanent | `/presentation/` | `next.config.ts` |
| `/bse-star-mutual-fund-form`, `/bse-star-form` | 308 Permanent | `/mutual-funds-form/` | `next.config.ts` |
| `/life-insurance-details` | App Redirect | `/life-insurance-form/` | `app/life-insurance-details/page.tsx` |
| `/wp-content/uploads/:path*` | 308 Permanent | `/images/:path*` | `next.config.ts` |
| `/wp-admin/`, `/wp-json/`, `/*.php$` | Disallow | Excluded in `robots.ts` (404/410 for removed WP endpoints) | `app/robots.ts` |

## 2. Google Search Console Post-Deployment Steps
1. Verify domain property (`wealthystep.com` / `www.wealthystep.com`) in Google Search Console and Bing Webmaster Tools.
2. Submit `https://www.wealthystep.com/sitemap.xml` (or canonical host configured in `NEXT_PUBLIC_SITE_URL`).
3. Use URL Inspection on `/` and key service pages to request re-indexing and confirm legacy WordPress titles/descriptions are replaced.
4. Monitor **Pages -> Why pages aren't indexed** for legacy 404/redirect cleanup.
