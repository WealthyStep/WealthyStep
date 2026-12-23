-- ============================================================================
-- WealthyStep — 01_PRODUCTION_PREFLIGHT.sql (READ-ONLY)
-- Target: Production Supabase (uyevqywljkyeqpjvyrjt)
-- Purpose: Inspect existing schema, row counts, RLS, grants, audit retention
--          functions, and legacy fallback recovery candidates WITHOUT modifying
--          any data or exposing raw customer PII.
-- ============================================================================

-- 1. Core tables presence & approximate row counts
SELECT
  schemaname,
  relname AS table_name,
  n_live_tup AS approx_rows
FROM pg_stat_user_tables
WHERE schemaname = 'public'
ORDER BY relname;

-- 2. Exact row counts for all expected business & audit tables (safe if some tables do not yet exist)
DO $$
DECLARE
  t TEXT;
  c BIGINT;
  tables TEXT[] := ARRAY[
    'clients',
    'documents',
    'otp_requests',
    'verified_sessions',
    'audit_logs',
    'health_insurance_proposals',
    'life_insurance_proposals',
    'bse_star_mf_accounts',
    'program_participants',
    'enquiries',
    'revoked_admin_sessions'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I', t) INTO c;
      RAISE NOTICE 'PREFLIGHT_ROW_COUNT | table=% | count=%', t, c;
    ELSE
      RAISE NOTICE 'PREFLIGHT_ROW_COUNT | table=% | status=MISSING_TABLE', t;
    END IF;
  END LOOP;
END
$$;

-- 3. Required columns check on audit_logs, program_participants, enquiries, revoked_admin_sessions
SELECT
  table_name,
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (
    (table_name = 'audit_logs' AND column_name IN ('actor_id', 'actor_role', 'module', 'result', 'correlation_id', 'user_agent'))
    OR (table_name = 'program_participants' AND column_name IN ('age', 'interested_in', 'consent_given', 'consent_text', 'session_date', 'notes'))
    OR (table_name = 'enquiries' AND column_name IN ('ref_id', 'email_status', 'email_error', 'ip_address', 'user_agent', 'updated_at'))
    OR (table_name = 'revoked_admin_sessions' AND column_name IN ('revocation_key', 'user_id', 'reason', 'revoked_at', 'expires_at'))
  )
ORDER BY table_name, column_name;

-- 4. RLS status across all public tables
SELECT
  tablename,
  rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- 5. Check any remaining grants to anon or authenticated (should be empty after migration)
SELECT
  grantee,
  table_name,
  privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND grantee IN ('anon', 'authenticated')
ORDER BY table_name, grantee, privilege_type;

-- 6. Inspect existing audit/cleanup functions and triggers
SELECT
  p.proname AS function_name,
  pg_get_function_identity_arguments(p.oid) AS args,
  p.prosecdef AS security_definer
FROM pg_proc p
WHERE p.pronamespace = 'public'::regnamespace
  AND p.proname IN (
    'ws_cleanup_old_logs',
    'ws_purge_audit_logs',
    'ws_protect_purge_audit_trail',
    'ws_cleanup_expired_revoked_sessions'
  )
ORDER BY p.proname;

SELECT
  trigger_name,
  event_object_table,
  action_timing,
  event_manipulation
FROM information_schema.triggers
WHERE event_object_schema = 'public'
  AND event_object_table = 'audit_logs'
ORDER BY trigger_name;

-- 7. Legacy audit_log_fallback diagnostics (NO raw PII exposed)
SELECT
  action,
  count(*) AS fallback_rows,
  min(created_at) AS earliest_at,
  max(created_at) AS latest_at
FROM public.audit_logs
WHERE details->>'persistedVia' = 'audit_log_fallback'
GROUP BY action
ORDER BY action;

-- 8. Check which fallback rows were NOT deleted and have no matching primary ID (counts only, no PII)
WITH deleted_ids AS (
  SELECT DISTINCT target_id::text AS id
  FROM public.audit_logs
  WHERE action LIKE '%_DELETED' AND target_id IS NOT NULL
)
SELECT
  a.action,
  count(*) FILTER (WHERE d.id IS NOT NULL) AS already_deleted_count,
  count(*) FILTER (WHERE d.id IS NULL) AS active_fallback_count
FROM public.audit_logs a
LEFT JOIN deleted_ids d
  ON d.id = COALESCE(NULLIF(a.target_id, ''), a.id::text)
WHERE a.details->>'persistedVia' = 'audit_log_fallback'
GROUP BY a.action
ORDER BY a.action;

-- 9. Administrator accounts summary (emails & app_metadata role only, no secrets)
SELECT
  id,
  email,
  raw_app_meta_data->>'role' AS app_role,
  created_at,
  last_sign_in_at
FROM auth.users
ORDER BY created_at;
