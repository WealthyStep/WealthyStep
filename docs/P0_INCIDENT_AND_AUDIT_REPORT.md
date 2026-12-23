# WEALTHY STEP — P0 PRODUCTION INCIDENT, DATA INTEGRITY, SECURITY & ADMIN PANEL AUDIT REPORT

**Date:** 2026-12-23  
**Production Website:** `https://wealthystep.com/`  
**Scope:** End-to-end investigation and permanent remediation of intermittent admin data visibility, missing audit logs, automatic 30-day audit retention deletion, session expiration, realtime sync accuracy, and sensitive PII exposure.  
**Deployment Status:** Implemented and verified locally (`main` working tree, **not committed or deployed** without explicit authorization).

---

## 1. Executive Incident Summary

During live production operation, administrators reported that records confirmed to exist in Supabase intermittently disappeared from the admin panel (showing `0` records or empty states), with inconsistent behavior across admin accounts and missing login/logout/operation audit trails.

**Root Cause Conclusion:** Records were **not** being physically deleted from primary business tables by normal viewing, **except** for older `audit_log_fallback` submissions vulnerable to the 30-day `pruneOldAuditLogs(30)` routine prior to Phase 4.1. Instead, intermittent disappearance and cross-account inconsistency were caused by **four compounding application defects**:
1. **1-Hour JWT Expiry vs. 7-Day Client Session (`AdminDashboardView.tsx` & `login/route.ts`):** Supabase JWTs expire after 1 hour (`3600s`), while `login/page.tsx` and `/api/admin/me/` stored a synthetic 7-day `expires_at` without any token refresh mechanism, causing silent `401`/WebSocket auth failures after 1 hour.
2. **Silent Error Suppression & `0`-Count Masquerading (`forms/route.ts` & Tab `fetch*`):** Failed queries in `/api/admin/forms/` returned `HTTP 200` with `count: 0`, and tab components rendered `"No proposals match..."` on failed initial loads or swallowed errors during silent refreshes.
3. **Misleading Realtime Status (`AdminDashboardView.tsx:471`):** `CHANNEL_ERROR` / `TIMED_OUT` set `realtimeStatus` back to `"live"` whenever `navigator.onLine` was `true`.
4. **Missing Audit Trails & Automatic 30-Day Retention Purge (`lib/audit.ts`, `login/route.ts`, `logout/route.ts`):** `recordAuditLog()` opportunistically triggered `pruneOldAuditLogs(30)` every 6 hours, and login, logout, sensitive attachment/document previews, and fallback `PATCH` updates were not audited.

---

## 2. Verified Root Causes & Issue Inventory

| ID | Severity | Root Cause | Affected Modules | Status |
| :--- | :---: | :--- | :--- | :--- |
| **INC-01** | **P0** | 1-hour Supabase JWT expiry with 7-day client `expires_at` and no token refresh | `AdminDashboardView.tsx`, `login/page.tsx`, `login/route.ts` | **FIXED** (`/api/admin/refresh/` + 45m proactive refresh) |
| **INC-02** | **P0** | Failed `/api/admin/forms/` & tab fetches masqueraded as `0` records / empty state | `app/api/admin/forms/route.ts`, `Health/Life/AdminDashboardView` | **FIXED** (`hasErrors`, `fetchError` state + Retry UI) |
| **INC-03** | **P0** | `recordAuditLog()` auto-ran `pruneOldAuditLogs(30)` every 6h; `sql/schema.sql` `ws_cleanup_old_logs()` deleted `audit_logs` | `lib/audit.ts`, `supabase/migrations/20261223000000_audit_integrity_and_security.sql` | **FIXED** (auto-deletion removed; `AUDIT_LOGS_PURGED` protected) |
| **INC-04** | **P1** | Missing audit logs on login, failed login, denied login, logout, attachment view, document preview, and fallback `PATCH` | `login/route.ts`, `logout/route.ts`, `attachments/view`, `documents/[id]/preview`, `[id]/route.ts` | **FIXED** |
| **INC-05** | **P1** | `AdminDashboardView.tsx` displayed `"live"` even on `CHANNEL_ERROR` / `TIMED_OUT` | `components/admin/AdminDashboardView.tsx` | **FIXED** (`"connecting"` / `"error"` + reconcile on subscribe) |
| **INC-06** | **P1** | `sb-access-token` set with `httpOnly: false` and `ip === "unknown"` bypassed login rate limit | `app/api/admin/login/route.ts` | **FIXED** (`httpOnly: true`, email fallback rate limit) |
| **INC-07** | **P1** | Unmasked PAN, Aadhaar, and Bank Account Numbers rendered directly in listing tables | `Health`, `Life`, `BseStarAccountsTab.tsx`, `lib/pii-mask.ts` | **FIXED** (`maskPan`, `maskAadhaar`, `maskBankAccount`) |
| **INC-08** | **P1** | `supabase-server.ts` fell back to `NEXT_PUBLIC_SUPABASE_ANON_KEY` if service-role key was missing; Copy SQL included `GRANT ALL ... TO anon, authenticated` | `lib/supabase-server.ts`, `Health`, `ProgramFeedbackTab.tsx` | **FIXED** |

---

## 3. Data Loss, Audit Logging & Security Findings

- **Data Loss Investigation:** No `TRUNCATE` or `DROP TABLE` statements exist. All `.delete()` calls are scoped to explicit admin `DELETE` endpoints or `pruneOldAuditLogs`. Automatic 30-day audit log deletion in `lib/audit.ts` and `ws_cleanup_old_logs()` has been permanently disabled; `AUDIT_LOGS_PURGED` and all form-submission fallback actions are excluded from manual purges.
- **Audit Logging Coverage:** Added `ADMIN_LOGIN_SUCCESS`, `ADMIN_LOGIN_FAILED`, `ADMIN_LOGIN_DENIED`, `ADMIN_LOGIN_RATE_LIMITED`, `ADMIN_LOGOUT`, `ADMIN_SESSION_REFRESH_FAILED`, `ATTACHMENT_VIEWED`, `ATTACHMENT_DOWNLOADED`, `DOCUMENT_PREVIEWED`, and fallback `PATCH` audit events. Sensitive keys (`password`, `token`, `otp`, `aadhar`, `bank_account`, `ifsc`) are automatically redacted by `sanitizeAuditDetails()`.
- **Database Migration:** Created non-destructive, idempotent migration [20261223000000_audit_integrity_and_security.sql](../supabase/migrations/20261223000000_audit_integrity_and_security.sql) adding `audit_logs` metadata columns + indexes, replacing `ws_cleanup_old_logs()`, and enforcing RLS + `REVOKE ALL FROM anon, authenticated`.

---

## 4. Modified & Added Files

- **New:** `supabase/migrations/20261223000000_audit_integrity_and_security.sql`, `lib/pii-mask.ts`, `app/api/admin/refresh/route.ts`, `lib/__tests__/audit-and-pii.test.ts`, `docs/P0_INCIDENT_AND_AUDIT_REPORT.md`
- **Modified:** `lib/audit.ts`, `lib/supabase-server.ts`, `app/api/admin/login/route.ts`, `app/api/admin/logout/route.ts`, `app/api/admin/forms/route.ts`, `app/api/admin/attachments/view/route.ts`, `app/api/admin/documents/[id]/preview/route.ts`, `app/api/admin/life-insurance-proposals/[id]/route.ts`, `app/api/admin/mutual-fund-accounts/[id]/route.ts`, `app/api/admin/program-participants/[id]/route.ts`, `app/admin/login/page.tsx`, `components/admin/AdminDashboardView.tsx`, `components/admin/HealthInsuranceProposalsTab.tsx`, `components/admin/LifeInsuranceProposalsTab.tsx`, `components/admin/BseStarAccountsTab.tsx`, `components/admin/ProgramFeedbackTab.tsx`

---

## 5. Verification Results (Local Production Build)

- `npm audit --omit=dev --audit-level=high`: Exit `0` (`0` vulnerabilities)
- `npm run lint`: Exit `0` (`0` errors, `0` warnings)
- `npm run typecheck`: Exit `0`
- `npm run test`: Exit `0` — **`159/159` passed** across `7` test files (including `4` new P0 audit/PII regression tests in `lib/__tests__/audit-and-pii.test.ts`)
- `npm run build`: Exit `0` (`69/69` static/SSG routes + all dynamic API routes)
- `npm run seo:check`: Exit `0` (`0` errors, `0` warnings)

---

## 6. Backup, Recovery, Deployment & Remaining Risks

- **Backup & Rollback:** Before running `supabase/migrations/20261223000000_audit_integrity_and_security.sql` in Production Supabase, export a schema/data backup (`pg_dump` or Supabase Dashboard backup). The migration uses `ADD COLUMN IF NOT EXISTS` and `CREATE OR REPLACE FUNCTION`, preserving 100% of existing rows. Vercel Production rollback remains **Vercel Dashboard → Deployments → Instant Rollback**.
- **Remaining Risks / Owner Actions:**
  1. Apply `supabase/migrations/20261223000000_audit_integrity_and_security.sql` in Production Supabase SQL Editor.
  2. Confirm `SUPABASE_SERVICE_ROLE_KEY` is set in Vercel Production Env Vars.
  3. Authorize committing/pushing these P0 fixes to `main` and deploying to Production, followed by live 2-admin multi-session smoke testing.
