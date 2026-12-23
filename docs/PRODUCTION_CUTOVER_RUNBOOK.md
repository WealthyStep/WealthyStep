# WealthyStep — Executable Production Cutover & Preflight Runbook

**Target Environment:** `https://wealthystep.com/` (Vercel Production + Supabase `uyevqywljkyeqpjvyrjt`)  
**Release Branch:** `release/p0-security-audit-and-revocation`  
**Strategy:** In-place, non-destructive upgrade of existing production database `uyevqywljkyeqpjvyrjt` (zero dev test data copied).

---

## 1. Read-Only Production SQL Preflight Queries (Run First in Supabase SQL Editor)

Run these **read-only** queries on `uyevqywljkyeqpjvyrjt` before taking any action. Do **not** modify any rows during preflight.

```sql
-- 1A. Existing tables & approximate row counts
SELECT schemaname, relname AS table_name, n_live_tup AS approx_rows
FROM pg_stat_user_tables
WHERE schemaname = 'public'
ORDER BY relname;

-- 1B. Exact row counts across all core business & audit tables
SELECT 'clients' AS tbl, count(*) FROM public.clients
UNION ALL SELECT 'documents', count(*) FROM public.documents
UNION ALL SELECT 'health_insurance_proposals', count(*) FROM public.health_insurance_proposals
UNION ALL SELECT 'life_insurance_proposals', count(*) FROM public.life_insurance_proposals
UNION ALL SELECT 'bse_star_mf_accounts', count(*) FROM public.bse_star_mf_accounts
UNION ALL SELECT 'program_participants', count(*) FROM public.program_participants
UNION ALL SELECT 'audit_logs', count(*) FROM public.audit_logs;

-- 1C. Check whether public.enquiries and public.revoked_admin_sessions already exist
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('enquiries', 'revoked_admin_sessions')
ORDER BY table_name;

-- 1D. Check required columns on program_participants and audit_logs
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (
    (table_name = 'program_participants' AND column_name IN ('age', 'interested_in', 'consent_given', 'consent_text', 'session_date', 'notes'))
    OR
    (table_name = 'audit_logs' AND column_name IN ('actor_id', 'actor_role', 'module', 'result', 'correlation_id', 'user_agent'))
  )
ORDER BY table_name, column_name;

-- 1E. Check RLS status and anon/authenticated table grants
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

SELECT grantee, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND grantee IN ('anon', 'authenticated')
ORDER BY table_name, grantee, privilege_type;

-- 1F. Inspect current ws_cleanup_old_logs definition (verify whether it still prunes audit_logs)
SELECT proname, pg_get_functiondef(oid)
FROM pg_proc
WHERE pronamespace = 'public'::regnamespace
  AND proname IN ('ws_cleanup_old_logs', 'ws_purge_audit_logs', 'ws_cleanup_expired_revoked_sessions');

-- 1G. Check for legacy audit_log_fallback records in production audit_logs
SELECT action, count(*) AS fallback_count, min(created_at) AS earliest, max(created_at) AS latest
FROM public.audit_logs
WHERE details->>'persistedVia' = 'audit_log_fallback'
GROUP BY action
ORDER BY action;

-- 1H. List production auth users (metadata/roles only, no secrets)
SELECT id, email, raw_app_meta_data->>'role' AS app_role, created_at, last_sign_in_at
FROM auth.users
ORDER BY created_at;
```

---

## 2. Production Backup & Restore Verification Procedure

1. **Supabase Database Backup:**
   - **Plan Check:** Supabase Free tier does **not** include automated daily backups or Point-in-Time Recovery (PITR). **Supabase Pro (~$25/month)** is required for automated daily backups / PITR (owner approval required).
   - **Before Migration:** In Supabase Dashboard (`uyevqywljkyeqpjvyrjt`) → **Database → Backups**, create/verify a fresh pre-migration backup (or run `pg_dump --format=custom --no-owner --no-privileges` using an authorized read/backup connection string to an encrypted local/offline archive).
   - **Restore Verification:** Confirm the backup file size is non-zero and `pg_restore --list <backup.dump>` lists all `public` tables (`clients`, `documents`, `health_insurance_proposals`, `life_insurance_proposals`, `bse_star_mf_accounts`, `program_participants`, `audit_logs`).
2. **Backblaze B2 Document Storage Backup:**
   - Verify the production B2 bucket is **private**, has **File Versioning / Object Lock** (or B2 Cloud Replication / `rclone sync` to an encrypted backup bucket) enabled, and is **separate** from the dev bucket (`wealthystep`).

---

## 3. Server-Side Session Lifetime vs. Revocation Retention

- **Application Setting:** `lib/admin-auth.ts` enforces `REVOKED_TTL_MS` = **`30 days`** (`ADMIN_REVOCATION_RETENTION_DAYS=30`), which exceeds the 7-day `sb-refresh-token` cookie `maxAge`.
- **Required Supabase Auth Setting (`uyevqywljkyeqpjvyrjt`):**
  - In **Supabase Dashboard → Authentication → Settings → Sessions**:
    - Set **Time-box user sessions** = `604800` seconds (7 days) or `2592000` seconds (30 days) *(requires Supabase Pro for custom session time-box/inactivity timeouts; Free tier does not expose configurable session time-box)*.
    - Ensure **JWT expiry** = `3600` seconds (1 hour).
  - *Note:* `POST /api/admin/logout/` also calls `supabaseServer.auth.admin.signOut(token, "local")` to invalidate the server-side refresh token immediately, and `revoked_admin_sessions` enforces distributed rejection for 30 days.

---

## 4. Coordinated Zero-Downtime Deployment Sequence

All 4 core production migrations are **strictly additive and backward-compatible** with the currently deployed `wealthystep.com` (`644f6ea`):
- `20261223000000_audit_integrity_and_security.sql` adds nullable/defaulted columns to `audit_logs`, disables `audit_logs` auto-pruning in `ws_cleanup_old_logs()`, and adds `ws_purge_audit_logs()`.
- `20261223000002_program_participants_columns.sql` adds `IF NOT EXISTS` columns/indexes to `program_participants`.
- `20261223000003_enquiries_schema.sql` creates `IF NOT EXISTS public.enquiries` + RLS.
- `20261223000004_admin_session_revocation.sql` creates `IF NOT EXISTS public.revoked_admin_sessions` + `ws_cleanup_expired_revoked_sessions()`.

**No maintenance window is required**, provided this exact order is followed:
1. Complete **Section 1 (Preflight)** and **Section 2 (Pre-Migration Backup)**.
2. Apply migrations `20261223000000`, `20261223000002`, `20261223000003`, `20261223000004` in order on `uyevqywljkyeqpjvyrjt`.
3. Run **Section 5 (Recovery Dry Run)** if Preflight Query `1G` returned any fallback rows.
4. Confirm all **Section 7 (Vercel Production Env Vars)** are set, including `OTP_PEPPER` and `NEXT_PUBLIC_SITE_URL=https://wealthystep.com`.
5. Push release branch, verify CI passes, merge to `main`, and deploy to Vercel Production.

---

## 5. Production-Specific Recovery Dry Run (Read-Only Before Any Write)

Only execute if Preflight Query `1G` returns `fallback_count > 0`. Run this **read-only dry run** first to inspect candidate records, excluding duplicates and intentionally deleted records:

```sql
-- Read-only dry run: identify fallback-only records not in primary tables and not subsequently deleted
WITH deleted_ids AS (
  SELECT DISTINCT target_id::text AS id
  FROM public.audit_logs
  WHERE action LIKE '%_DELETED' AND target_id IS NOT NULL
)
SELECT
  a.id AS audit_id,
  a.action,
  a.target_id,
  a.created_at,
  a.details->>'email' AS email_hint,
  (d.id IS NOT NULL) AS was_deleted
FROM public.audit_logs a
LEFT JOIN deleted_ids d ON d.id = a.target_id::text
WHERE a.details->>'persistedVia' = 'audit_log_fallback'
ORDER BY a.created_at ASC;
```

- **Rule:** Recover **only** rows where `was_deleted = false` and no equivalent record exists in the target primary table. Do **not** restore ambiguous or historical deleted records.

---

## 6. Safe Rollback Strategy

- **Application Rollback:** If the new deployment exhibits issues, trigger **Vercel Dashboard → Deployments → Instant Rollback** to `644f6ea`.
- **Database Compatibility & Prohibition:** All 4 additive migrations (`20261223000000`–`20261223000004`) are compatible with `644f6ea`. **Do NOT** roll back `20261223000000` (never restore automatic `audit_logs` deletion in `ws_cleanup_old_logs()`), **do NOT** drop `revoked_admin_sessions`, and **do NOT** reintroduce `audit_log_fallback` persistence.

---

## 7. Final Production Env Var Checklist, Smoke Tests & Monitoring

### Required Vercel Production Environment Variables
- `NEXT_PUBLIC_SUPABASE_URL=https://uyevqywljkyeqpjvyrjt.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `ADMIN_EMAILS` (production admins only — no `test-admin-*` emails)
- `OTP_PEPPER` (32+ byte random secret)
- `ADMIN_REVOCATION_RETENTION_DAYS=30`
- `NEXT_PUBLIC_SITE_URL=https://wealthystep.com` (`www.wealthystep.com` → `https://wealthystep.com` HTTP `308`)
- `B2_ENDPOINT`, `B2_REGION`, `B2_BUCKET_NAME`, `B2_KEY_ID`, `B2_APPLICATION_KEY` (production private B2 bucket)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`, `EMAIL_TO`
- `CLOUDFLARE_TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY`

### Post-Deployment Verification & Monitoring
1. **Smoke Tests:** `GET https://wealthystep.com/` → `200`; `GET https://www.wealthystep.com/` → `308`; unauthenticated `GET /api/admin/forms/` → `401`.
2. **Two-Admin & Revocation Verification:** Sign in with two genuine production admins; verify matching dashboard counts, Show/Hide PII reveal (`*_PII_REVEALED` in `audit_logs` with no raw PII), `POST /api/admin/refresh/` → `200`, and `POST /api/admin/logout/` → token replay & `/api/admin/refresh/` both return `401`.
3. **Public Form & Audit Integrity:** Submit one controlled test enquiry via chatbot/form (and delete cleanly afterwards), confirming `200`/`201` primary DB persistence and `ADMIN_*` audit events preserved (`trg_protect_audit_purge_trail` active).
4. **Post-Deployment Monitoring (First 48 Hours):** Watch Vercel Runtime Logs for `503` (revocation store or primary DB errors), `401` spikes, and `audit_logs` `result = 'failure'` events; schedule periodic `SELECT public.ws_cleanup_expired_revoked_sessions();` if needed.
