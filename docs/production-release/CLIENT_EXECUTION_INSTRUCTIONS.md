# WealthyStep — Client Production SQL Execution Instructions

Follow these steps in exact order during the approved production upgrade window.

---

## Step 1: Select the Correct Production Supabase Project
1. Log into the **Supabase Dashboard**.
2. Open **ONLY** the Production project: **`uyevqywljkyeqpjvyrjt`** (used by `https://wealthystep.com`).
3. **Do NOT** run these scripts on the development project (`cfovajnpjxawuctmnwuy`).

---

## Step 2: Take and Verify a Restorable Database Backup
1. In Supabase Dashboard (`uyevqywljkyeqpjvyrjt`) → **Database → Backups**, take/confirm a fresh pre-migration backup snapshot (requires Supabase Pro for automated daily backups / PITR).
2. Confirm your **Backblaze B2** production bucket is private and has versioning/backup enabled.
3. **Do NOT proceed to Step 6 until the backup is confirmed.**

---

## Step 3: Run the Read-Only Preflight SQL
1. Open **SQL Editor** in Supabase (`uyevqywljkyeqpjvyrjt`).
2. Paste the full contents of **`01_PRODUCTION_PREFLIGHT.sql`** and click **Run**.
3. This script is **100% read-only** and prints row counts, table/column status, RLS/grants, and any `audit_log_fallback` counts (no PII).

---

## Step 4: Confirm Preflight Results
Save/share the preflight output with your engineering team to confirm:
- All core tables (`clients`, `documents`, `audit_logs`, etc.) are present with expected row counts.
- Whether `active_fallback_count` in Query 8 is `0` or `> 0`.
- Only genuine production administrators appear in Query 9 (`auth.users`).

---

## Step 5: Start the Approved Maintenance Window
- Although `02_WEALTHYSTEP_PRODUCTION_MIGRATION.sql` is additive and zero-downtime compatible, executing during a brief low-traffic / maintenance window avoids concurrent form writes skewing pre- vs. post-migration row-count checks.

---

## Step 6: Execute the Consolidated Production Migration
1. Open a new **SQL Editor** tab in **`uyevqywljkyeqpjvyrjt`**.
2. Paste the full contents of **`02_WEALTHYSTEP_PRODUCTION_MIGRATION.sql`** and click **Run**.
   - *Note on Supabase SQL Editor Warning:* Supabase's static linter may still show a generic *"destructive operations"* confirmation because the script contains `DROP TRIGGER IF EXISTS`, `DROP POLICY IF EXISTS`, and `DELETE FROM` inside the cleanup/purge function definitions. It does **not** drop tables or delete customer data when executed; click **Run this query** to proceed.
3. The script runs inside a single `BEGIN ... COMMIT` transaction:
   - If any prerequisite fails or any row count decreases, it **aborts and rolls back automatically** with zero changes applied.
   - If it succeeds, Supabase displays `Success. No rows returned`.
4. *(Optional — ONLY if Step 3 reported `active_fallback_count > 0` and you want to recover missing fallback records):* Run Step 1 of `04_PRODUCTION_DATA_RECOVERY_OPTIONAL.sql` first, review the dry-run rows, and only then run the `BEGIN ... COMMIT` block.

---

## Step 7: Execute Post-Migration Verification
1. Open a new **SQL Editor** tab in **`uyevqywljkyeqpjvyrjt`**.
2. Paste the full contents of **`03_PRODUCTION_POST_MIGRATION_VERIFY.sql`** and click **Run**.
3. Confirm:
   - All 11 tables exist with `rowsecurity = true` (`clients`, `documents`, `audit_logs`, `otp_requests`, `verified_sessions`, `program_participants`, `health_insurance_proposals`, `life_insurance_proposals`, `bse_star_mf_accounts`, `enquiries`, `revoked_admin_sessions`).
   - Query 4 (grants to `anon`/`authenticated`) returns **0 rows**.
   - Query 6 (`still_deletes_audit_logs`) returns **`false`**.
   - All row counts match or exceed your Step 3 preflight counts.

---

## Step 8: Confirm Success or Report Errors
- Share the `03_PRODUCTION_POST_MIGRATION_VERIFY.sql` results with your engineering team.
- If any error occurred in Step 6, copy the exact error message and stop — **do not** run destructive commands.

---

## Step 9: Coordinate Compatible Application Deployment
1. In **Vercel Dashboard → Project → Settings → Environment Variables (Production)**, confirm:
   - `NEXT_PUBLIC_SUPABASE_URL=https://uyevqywljkyeqpjvyrjt.supabase.co`
   - `OTP_PEPPER` (strong 32+ byte random secret)
   - `ADMIN_REVOCATION_RETENTION_DAYS=30`
   - `ADMIN_EMAILS`, `NEXT_PUBLIC_SITE_URL=https://wealthystep.com`, Production Supabase/B2/SMTP/Turnstile keys.
2. Deploy the approved `release/p0-security-audit-and-revocation` release candidate to Vercel Production and run the post-deploy smoke tests.

---

## Step 10: Handling Migration Failures Safely
- Because `02_WEALTHYSTEP_PRODUCTION_MIGRATION.sql` runs in a single transaction, a failed run leaves the database **unchanged**.
- If a post-migration application issue occurs, use **Vercel Instant Rollback** on the web app; **do NOT** drop tables or restore automatic `audit_logs` deletion.
