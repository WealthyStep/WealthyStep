-- ============================================================================
-- WealthyStep — 03_PRODUCTION_POST_MIGRATION_VERIFY.sql (READ-ONLY)
-- Target: Production Supabase (uyevqywljkyeqpjvyrjt)
-- Purpose: Verify all tables, columns, RLS, grants, functions, triggers,
--          and preserved row counts after 02_WEALTHYSTEP_PRODUCTION_MIGRATION.sql.
-- ============================================================================

-- 1. Verify exact row counts across all tables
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
      RAISE NOTICE 'POST_VERIFY_ROW_COUNT | table=% | count=%', t, c;
    ELSE
      RAISE EXCEPTION 'VERIFY FAILED: Missing expected table public.%', t;
    END IF;
  END LOOP;
END
$$;

-- 2. Verify all required columns exist
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (
    (table_name = 'audit_logs' AND column_name IN ('actor_id', 'actor_role', 'module', 'result', 'correlation_id', 'user_agent'))
    OR (table_name = 'program_participants' AND column_name IN ('age', 'interested_in', 'consent_given', 'consent_text', 'session_date', 'notes'))
    OR (table_name = 'enquiries' AND column_name IN ('ref_id', 'email_status', 'email_error', 'ip_address', 'user_agent', 'updated_at'))
    OR (table_name = 'revoked_admin_sessions' AND column_name IN ('revocation_key', 'user_id', 'reason', 'revoked_at', 'expires_at'))
  )
ORDER BY table_name, column_name;

-- 3. Verify RLS enabled on all 11 sensitive tables
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN (
    'clients', 'documents', 'audit_logs', 'otp_requests', 'verified_sessions',
    'program_participants', 'health_insurance_proposals', 'life_insurance_proposals',
    'bse_star_mf_accounts', 'enquiries', 'revoked_admin_sessions'
  )
ORDER BY tablename;

-- 4. Verify ZERO grants remain for anon / authenticated (must return 0 rows)
SELECT grantee, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND grantee IN ('anon', 'authenticated')
  AND table_name IN (
    'clients', 'documents', 'audit_logs', 'otp_requests', 'verified_sessions',
    'program_participants', 'health_insurance_proposals', 'life_insurance_proposals',
    'bse_star_mf_accounts', 'enquiries', 'revoked_admin_sessions'
  );

-- 5. Verify required functions and trigger
SELECT
  p.proname AS function_name,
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
  AND trigger_name = 'trg_protect_audit_purge_trail';

-- 6. Verify ws_cleanup_old_logs no longer references DELETE FROM public.audit_logs
SELECT
  proname,
  (pg_get_functiondef(oid) ILIKE '%DELETE FROM public.audit_logs%') AS still_deletes_audit_logs
FROM pg_proc
WHERE pronamespace = 'public'::regnamespace
  AND proname = 'ws_cleanup_old_logs';
