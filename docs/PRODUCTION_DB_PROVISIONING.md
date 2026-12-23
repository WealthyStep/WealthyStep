# WealthyStep — Production Database Provisioning & Cutover Runbook

> **Live Environment Finding (Read-Only Verified):**  
> - **Live Production (`https://wealthystep.com/`):** Currently connected to Supabase project `uyevqywljkyeqpjvyrjt.supabase.co` (Vercel deployment `bom1`, HSTS + CSP active, `/api/health/` `200`).  
> - **Development / Testing (`d:\Projects\wealthystep\.env.local`):** Connected to separate Supabase project `cfovajnpjxawuctmnwuy.supabase.co` and dev Backblaze B2 bucket `wealthystep` (`s3.us-east-005.backblazeb2.com`), containing developer/synthetic test data (`test-admin-1@wealthystep.com`, `test-admin-2@wealthystep.com`, `@example.com` test rows) plus `admin@wealthystep.com`.  
> - **Strategy:** Because `uyevqywljkyeqpjvyrjt.supabase.co` is already separate from dev and serves live traffic, use **Path A (In-Place Non-Destructive Upgrade of `uyevqywljkyeqpjvyrjt.supabase.co`)** to preserve all existing customer records, documents, and audit history. Use **Path B** only if provisioning a brand-new isolated Supabase project.

---

## 1. Required Vercel Production Environment Variables (All Routes)

Configure in **Vercel Dashboard → Project → Settings → Environment Variables (Production)** (never commit secrets to Git):

- **Supabase:**
  - `NEXT_PUBLIC_SUPABASE_URL` — Production Supabase URL (`https://uyevqywljkyeqpjvyrjt.supabase.co`)
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Production anon key
  - `SUPABASE_SERVICE_ROLE_KEY` — Production `service_role` key (server-only)
- **Authentication, Session & OTP Security:**
  - `ADMIN_EMAILS` — Comma-separated authorized production admin emails
  - `OTP_PEPPER` — Strong random 32+ byte secret (required in `NODE_ENV=production` for policy-download OTP hashing)
  - `ADMIN_REVOCATION_RETENTION_DAYS=30` *(Optional override; defaults to `30` days. In Supabase Dashboard → Auth → Settings, set server-side Session Time-box / Inactivity timeout `<= 30 days` so server-side refresh tokens cannot outlive `revoked_admin_sessions`.)*
- **Canonical Site & Analytics:**
  - `NEXT_PUBLIC_SITE_URL=https://wealthystep.com`
  - `NEXT_PUBLIC_GA_MEASUREMENT_ID` — Leave unset until the verified GA4 measurement ID is provided
- **Backblaze B2 (Private Document Vault):**
  - `B2_ENDPOINT`, `B2_REGION`, `B2_BUCKET_NAME`, `B2_KEY_ID`, `B2_APPLICATION_KEY` — Production **private** Backblaze B2 bucket (separate from dev bucket)
- **Email & Anti-Bot Protection:**
  - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`, `EMAIL_TO`
  - `CLOUDFLARE_TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY`

---

## 2. Path A — Upgrade Existing Live Production Database (`uyevqywljkyeqpjvyrjt.supabase.co`)

1. **Mandatory Pre-Migration Backup:**
   - Trigger a manual backup / snapshot in Supabase Dashboard (or `pg_dump` via authorized production connection string) before running any DDL.
   - Verify Backblaze B2 bucket versioning / lifecycle / backup is enabled so stored policy documents are restorable.
2. **Execute Non-Destructive Additive Migrations (In Exact Order via Supabase SQL Editor):**
   1. `supabase/migrations/20261223000000_audit_integrity_and_security.sql` *(Enriches `audit_logs`, disables auto-pruning in `ws_cleanup_old_logs`, adds `trg_protect_audit_purge_trail` + atomic `ws_purge_audit_logs`, locks down `anon`/`authenticated`)*
   2. `supabase/migrations/20261223000002_program_participants_columns.sql` *(Adds missing participant columns & indexes)*
   3. `supabase/migrations/20261223000003_enquiries_schema.sql` *(Ensures `public.enquiries` table, indexes, and strict RLS)*
   4. `supabase/migrations/20261223000004_admin_session_revocation.sql` *(Creates `public.revoked_admin_sessions` + `ws_cleanup_expired_revoked_sessions()`)*
3. **Conditional Fallback Recovery Check (Read-Only First):**
   - Run `SELECT count(*) FROM public.audit_logs WHERE details->>'persistedVia' = 'audit_log_fallback';`
   - Only if count `> 0`, review those rows and run `supabase/migrations/20261223000001_recover_audit_fallback_records.sql`. Do **not** restore the unresolved historical missing mutual fund record (`abfdfdd0-115d-4c16-87ba-40eb1108819e` from dev).
4. **Admin Accounts Check:**
   - Confirm all genuine production admin users have `app_metadata: {"role": "admin"}` and are listed in `ADMIN_EMAILS`.
   - Confirm `test-admin-1@wealthystep.com` and `test-admin-2@wealthystep.com` do **not** exist in production.

---

## 3. Path B — Fresh Isolated Production Database Provisioning (Only If Creating a New Project)

Run each file in **Supabase Dashboard → SQL Editor** in this exact order (base schemas verified compatible with all subsequent migrations):
1. `sql/schema.sql`
2. `sql/health_insurance_proposals.sql`
3. `sql/life_insurance_proposals.sql`
4. `sql/bse_star_mf_accounts.sql`
5. `sql/program_participants.sql`
6. `supabase/migrations/20261109000000_security_remediation_and_enquiries.sql`
7. `supabase/migrations/20261223000000_audit_integrity_and_security.sql`
8. `supabase/migrations/20261223000002_program_participants_columns.sql`
9. `supabase/migrations/20261223000003_enquiries_schema.sql`
10. `supabase/migrations/20261223000004_admin_session_revocation.sql`

---

## 4. Provisioning Costs Requiring Owner Approval
- **Supabase Pro (~$25/month per project):** Required for automated daily backups and Point-in-Time Recovery (PITR) on production (Free tier has no automated backups).
- **Backblaze B2:** Free up to 10 GB; pay-as-you-go beyond 10 GB (~$6/TB/month storage).
- **Vercel:** Existing plan; Pro ($20/user/month) only if team/commercial seats are required.
- *No paid infrastructure has been created.*

---

## 5. Safe Deployment Sequence & Post-Deployment Smoke Tests
1. Complete Section 1 (Vercel Production Env Vars) and Section 2 (Path A backup + migrations on `uyevqywljkyeqpjvyrjt.supabase.co`).
2. Configure Vercel Domains: `wealthystep.com` as primary and `www.wealthystep.com` → `https://wealthystep.com` HTTP `308` permanent redirect.
3. **Only after explicit owner authorization:** commit release candidate on a release branch, push to GitHub, confirm CI passes (`npm audit --omit=dev`, lint, typecheck, unit tests, build, Playwright/Axe, SEO crawl), merge/deploy to Vercel Production.
4. **Post-Deploy Smoke Tests:**
   - `GET https://wealthystep.com/` → `200`, `GET https://www.wealthystep.com/` → `308` to `https://wealthystep.com/`.
   - `GET https://wealthystep.com/api/admin/forms/` (unauthenticated) → `401`.
   - Admin login (`ADMIN_LOGIN_SUCCESS` logged) → view dashboard & PII reveal (`*_PII_REVEALED` logged) → logout (`ADMIN_LOGOUT` logged, `revoked_admin_sessions` row written) → replay token & `/api/admin/refresh/` → `401`.
   - Submit test enquiry/form → verify `200`/`201` primary table persistence (failed DB writes return `503` retryable, never silent `audit_logs` fallback).

---

## 6. Backup, Restore & Safe Rollback Procedure
- **Rollback Rule:** Never roll back `20261223000000`–`20261223000004` database security protections (never re-enable automatic `audit_logs` deletion in `ws_cleanup_old_logs()` and never reintroduce `audit_log_fallback` persistence).
- **Application Rollback:** Use **Vercel Dashboard → Deployments → Instant Rollback** to the previous verified production deployment. All additive columns/tables (`revoked_admin_sessions`, `enquiries`, `program_participants` columns) are backward-compatible.
- **Database Restore:** If a DDL error occurs during migration, restore from the pre-migration Supabase snapshot / `pg_dump` before opening traffic.
