# WealthyStep — Development Final E2E & Regression Verification Report

**Date:** 2026-12-23  
**Environment:** Development Supabase (`cfovajnpjxawuctmnwuy.supabase.co`) & Localhost (`http://localhost:3099`)  
**Workspace:** `d:\Projects\wealthystep` (uncommitted; **NOT committed, pushed, or deployed**)

---

## 1. Confirmed Root Causes for Immediate Post-Login Logout & `permission denied for table audit_logs`

Live browser debugging against `cfovajnpjxawuctmnwuy.supabase.co` identified **two interacting root causes** that mocked unit tests did not catch:

1. **Singleton `supabaseServer` Auth-Session Pollution (`lib/supabase-server.ts`, `login/route.ts`, `refresh/route.ts`):**
   - `POST /api/admin/login/` and `POST /api/admin/refresh/` previously called `supabaseServer.auth.signInWithPassword(...)` and `supabaseServer.auth.refreshSession(...)` on the shared `supabaseServer` singleton.
   - In `@supabase/supabase-js` v2, `persistSession: false` only disables `localStorage` persistence; calling `signInWithPassword` or `refreshSession` still mutates the client instance's in-memory `Authorization` header from `service_role` to the logged-in `authenticated` user's JWT.
   - Because `20261223000000_audit_integrity_and_security.sql` revoked `anon`/`authenticated` privileges (`REVOKE ALL ... FROM anon, authenticated`), every subsequent `supabaseServer.from(...)` call in that server instance executed as `authenticated` and failed with `permission denied for table audit_logs`.
   - **Fix:** Added `createSupabaseAuthClient()` in `lib/supabase-server.ts` so `login/route.ts` and `refresh/route.ts` use a fresh per-request ephemeral auth client, leaving `supabaseServer` permanently pinned to `service_role`.

2. **Duplicated `Authorization` Header in `adminFetch()` (`lib/admin-fetch.ts`):**
   - `buildHeaders()` copied `new Headers(init.headers)` via `.forEach((v, k) => base[k] = v)` (lowercase `"authorization"`) and then set `base["Authorization"] = "Bearer ..."`.
   - When `AdminDashboardView.tsx` passed `getAuthHeaders()` (which already contained `Authorization`), Fetch API merged both keys into a malformed comma-separated header (`Bearer <jwt>, Bearer <jwt>`, length `1676` vs `830`).
   - `requireAdmin()` rejected the malformed token with `401 Unauthorized. Invalid or expired session.` on `/api/admin/forms/` and `/api/admin/storage/metrics/`, triggering an immediate `/admin/login/?expired=1` redirect loop.
   - **Fix:** `buildHeaders()` now uses a case-insensitive `Headers` instance (`h.set("Authorization", ...)`), and `AdminDashboardView.tsx` adds a single-fire `sessionExpiredRef` guard on `handleSessionExpired()`.

3. **Non-Idempotent `maskAadhaar()` (`lib/pii-mask.ts`):**
   - Calling `maskAadhaar("XXXX-XXXX-9012")` stripped non-digits (`"9012"`), collapsing an already-masked Aadhaar into `"XXXX"`.
   - **Fix:** Added early return for `/^X{4}-X{4}-\d{4}$/i`.

### Why Previous Mocked Tests Missed These
- Mocked unit tests for `adminFetch()` passed `{}` for `init.headers`, never combining `getAuthHeaders()` with `adminFetch`.
- Unit tests mocked `supabaseServer` rather than calling `signInWithPassword()` followed by `from("audit_logs").insert(...)` against a real RLS-locked Supabase instance.

---

## 2. Before-and-After HTTP & Browser Verification

| Flow / Endpoint | Before Fix (Observed) | After Fix (Observed Live) |
| :--- | :--- | :--- |
| `POST /api/admin/login/` | `200` + `permission denied for table audit_logs` | **`200`** + `ADMIN_LOGIN_SUCCESS` persisted in `audit_logs` |
| `GET /api/admin/me/` | `401` | **`200`** |
| `GET /api/admin/forms/` | `401` (`authLen: 1676`) | **`200`** (`hasErrors: false`) |
| `GET /api/admin/storage/metrics/` | `401` | **`200`** |
| `GET /api/admin/clients/`, `/insurance-proposals/`, `/life-insurance-proposals/`, `/mutual-fund-accounts/`, `/program-participants/`, `/audit-logs/` | Blocked by redirect loop | **All `200`** |
| `POST /api/admin/refresh/` -> `GET /api/admin/forms/` | `200` -> `401` loop | **`200` -> `200`** |
| Browser Page Reload on `/admin/dashboard/` | Redirected to `/admin/login/?expired=1` | **Stays authenticated on `/admin/dashboard/`** |
| Explicit `Sign Out` -> `GET /api/admin/forms/` (UI & raw `Bearer` token) | Raw `Bearer` token returned `200` | **`ADMIN_LOGOUT` logged -> `401 Unauthorized. Session has been revoked.`** |

---

## 3. Recovered Record Integrity & Dev DB Preservation

- **16/16** recoverable records verified against original `audit_logs` payloads (`allTimestampsMatch: true`, zero duplicates):
  - `program_participants`: `3` | `health_insurance_proposals`: `5` (`+2`) | `life_insurance_proposals`: `6` (`+4`) | `bse_star_mf_accounts`: `11` (`+7`) | `clients`: `2` | `documents`: `8` | `audit_logs`: `68` (19 baseline + live E2E audit events, 0 deleted).
- **1 missing `primary_db` record (`abfdfdd0-115d-4c16-87ba-40eb1108819e`):** Confirmed pre-audit-logging deletion from `bse_star_mf_accounts`; intentionally left un-restored.
- **9-vs-10 Email Discrepancy Resolved:** Re-verified exact count is **10** of 17 records with `equivalentEmailInPrimary: true` (repeated test submissions sharing an email, not duplicate IDs).

---

## 4. Real Two-Admin Database-Backed E2E Results (`e2e/two-admin-db.spec.ts`)

Executed against `http://localhost:3000` and `cfovajnpjxawuctmnwuy.supabase.co` with two independent provisioned admin accounts in separate Playwright browser contexts (re-run after final `lib/admin-auth.ts` logout revocation edit):
- **Result:** **1/1 passed (46.1s)**
- **Observed Latency (8 live DB/API operations):** `p50: 576 ms`, `p95: 1947 ms`, `max: 1947 ms`
- **Verified Behaviors:** Dual login, identical live counts, page reload persistence, all 9 admin GET APIs returning `200`, synthetic Health Proposal creation (`persistedVia: "primary_db"`), cross-admin status update (`In Review`), default PII masking (`ABXXXX234F`, `XXXX-XXXX-9012`, `XXXXXXXX6789`), audited Show/Hide PII reveal (`HEALTH_INSURANCE_PII_REVEALED` with zero raw PII in `audit_logs`), **Participants Form** (`20261223000002_program_participants_columns.sql` applied -> `POST /api/program/submit/` returned `201`, Admin B saw participant in UI and updated status to `Interested`), **Life Insurance** (`POST /api/insurance/life-proposal/` -> `201` after removing non-existent `admin_notes`/`priority`/`followup_notes`/`source` columns and adding `proposal_ref`, `notes: []`, `status: "new"` + `?reveal=1` verified), **Mutual Funds** (`POST /api/mutual-funds/account-opening/` -> `201` + `?export=1` verified), Client Vault create/delete, atomic `ws_purge_audit_logs` (`days: 1`), `POST /api/admin/refresh/` -> `200` on `/api/admin/forms/`, and `Sign Out` -> `401`.

---

## 5. Quality Gate Results (After Final Edits)

| Gate | Command | Result |
| :--- | :--- | :--- |
| Dependency Audit | `npm audit --omit=dev` | **0 vulnerabilities** (`es-toolkit` & `hono` patched via `npm audit fix`) |
| ESLint | `npm run lint` | **0 errors, 0 warnings** |
| TypeScript | `npm run typecheck` | **0 errors** |
| Unit & Regression Suite | `npm run test` (`vitest run`) | **10/10 files passed, 175/175 tests passed** |
| Production Build | `npm run build` | **Passed (69/69 static pages + API routes)** |
| SEO QA | `npm run seo:check` | **0 errors, 0 warnings** |
| Playwright Public E2E & Axe | `npx playwright test e2e/seo-a11y.spec.ts` (`next start -p 3099`) | **14/14 passed (34.2s)** |
| Production SEO Crawl | `node scripts/prod-seo-crawl.mjs` (`127.0.0.1:3099`) | **23 sitemap URLs, 6 redirects, 0 errors** |

---

## 6. Soak Test, Distributed Revocation, Enquiries Migration & Final Verdict

1. **`public.enquiries` Migration Applied & Verified:** [20261223000003_enquiries_schema.sql](file:///d:/Projects/wealthystep/supabase/migrations/20261223000003_enquiries_schema.sql) was applied to `cfovajnpjxawuctmnwuy.supabase.co`. `POST /api/chatbot/submit/` returned `200` (`persisted: true`), persisted to `public.enquiries` (subsequently cleaned up; `enquiries: 0`), and rejected invalid payloads with `400`.
2. **80-Minute Wall-Clock Two-Admin Soak Test Completed (`1h15m12s`, 17 checkpoints):**
   - **Window:** `2026-12-22T20:42:55.650Z` to `2026-12-22T21:58:07.419Z`.
   - **Admin A (proactive `POST /api/admin/refresh/` at `T+45m` `2026-12-22T21:28:02.627Z` -> `200`):** `GET /api/admin/forms/` remained `200` at every checkpoint from `T+0m` through `T+75m` (past the 1-hour JWT boundary).
   - **Admin B (control, no refresh):** `GET /api/admin/forms/` remained `200` from `T+0m` through `T+55m`, then expired cleanly with `401` at `T+60m` (`2026-12-22T21:43:04.704Z`) through `T+75m`.
3. **Durable Distributed Session Revocation (`20261223000004_admin_session_revocation.sql`):**
   - **Two-Process Live Verification (`next start -p 3098` & `next start -p 3099`):**
     - Logged in Session 1 on Server A -> `200` on both Server A & Server B.
     - Logged out Session 1 on Server A (`200`) -> replayed Session 1 token on Server A (`401`) and Server B (`401`, even with Server B's `tokenCache` warm).
     - Restarted both Server A and Server B -> replayed Session 1 token on both (`401` / `401`).
     - Attempted `POST /api/admin/refresh/` with Session 1's refresh token -> `401`.
     - Concurrent `logout` + `refresh` race on Session 3 -> follow-up replay of rotated token returned `401`.
     - Unrelated sessions (Admin 1 Session 2 & Admin 2) remained `200` on both servers.
     - DB checks: `hasOnlyHashedKeys: true` (`sid:<sha256>`), `retentionDays: 7` (matches `sb-refresh-token` cookie `maxAge`), `anonBlocked: true` (`permission denied for table revoked_admin_sessions`), `ws_cleanup_expired_revoked_sessions()` returned `cleanupErr: null` and preserved `audit_logs` (`156` before and after).
   - **Fail-Closed Unit Tests (`lib/__tests__/durable-session-revocation.test.ts`):** Verified `503` on `requireAdmin` if revocation store query fails, and `503` on `POST /api/admin/logout/` if durable revocation write fails.
4. **Preserved Dev DB Row Counts (Verified Post-Suite):** `clients: 2`, `documents: 8`, `program_participants: 3`, `health_insurance_proposals: 5`, `life_insurance_proposals: 6`, `bse_star_mf_accounts: 11`, `enquiries: 0`.
5. **Local Fresh DB Provisioning via Docker:** Blocked on this workstation because Docker Desktop is not installed (`supabase` CLI `3.7.0` is present, `docker` is absent). Fresh isolated DB provisioning requires creating a new Supabase project in the owner's Supabase Dashboard per [PRODUCTION_DB_PROVISIONING.md](file:///d:/Projects/wealthystep/docs/PRODUCTION_DB_PROVISIONING.md).

### Final Verdict
- **Development Acceptance:** **GO** — All 5 new migrations applied and verified, durable distributed session revocation verified across independent processes and restarts, 5/5 public forms persisting to primary tables, 16/16 fallback records recovered without data loss, two-admin sync and 80-minute session soak verified, and 0 production dependency vulnerabilities (`npm audit --omit=dev`).
- **Production Release:** **NO-GO** — Pending fresh production Supabase project provisioning, production secrets/domain confirmation, and explicit owner authorization to commit, push, and deploy.
