-- ============================================================================
-- WealthyStep — 02_WEALTHYSTEP_PRODUCTION_MIGRATION.sql
-- Target: Existing Production Supabase Database (uyevqywljkyeqpjvyrjt)
-- Mode:   Transactional, Idempotent, Non-Destructive In-Place Upgrade
-- Safety: Preserves 100% of existing customer records, proposals, accounts,
--         participants, documents, and audit history. Contains NO dev data,
--         NO hardcoded IDs, and NO automatic fallback backfill.
-- ============================================================================

BEGIN;

-- 0. Extensions & Schema Prerequisite Assertions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

DO $$
DECLARE
  req_tbl TEXT;
  required_base TEXT[] := ARRAY[
    'clients',
    'documents',
    'audit_logs',
    'otp_requests',
    'verified_sessions'
  ];
BEGIN
  FOREACH req_tbl IN ARRAY required_base LOOP
    IF to_regclass('public.' || req_tbl) IS NULL THEN
      RAISE EXCEPTION 'ABORT: Required base table public.% does not exist. Verify you are connected to the correct production database.', req_tbl;
    END IF;
  END LOOP;
END
$$;

-- 0b. Capture Pre-Migration Row Counts in transaction-local setting (no temp table needed)
DO $$
DECLARE
  t TEXT;
  c BIGINT;
  v_counts JSONB := '{}'::jsonb;
  tracked TEXT[] := ARRAY[
    'clients',
    'documents',
    'otp_requests',
    'verified_sessions',
    'audit_logs',
    'health_insurance_proposals',
    'life_insurance_proposals',
    'bse_star_mf_accounts',
    'program_participants',
    'enquiries'
  ];
BEGIN
  FOREACH t IN ARRAY tracked LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I', t) INTO c;
      v_counts := v_counts || jsonb_build_object(t, c);
    END IF;
  END LOOP;
  PERFORM set_config('ws.pre_counts', v_counts::text, true);
END
$$;

-- ============================================================================
-- 1. Enrich audit_logs Schema & Indexes (Non-Destructive)
-- ============================================================================
ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS actor_id TEXT,
  ADD COLUMN IF NOT EXISTS actor_role TEXT DEFAULT 'admin',
  ADD COLUMN IF NOT EXISTS module TEXT,
  ADD COLUMN IF NOT EXISTS result TEXT DEFAULT 'success',
  ADD COLUMN IF NOT EXISTS correlation_id TEXT,
  ADD COLUMN IF NOT EXISTS user_agent TEXT;

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at_desc ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs (action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs (actor);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target_type ON public.audit_logs (target_type);

-- ============================================================================
-- 2. Permanently Disable Automatic audit_logs Deletion in ws_cleanup_old_logs
--    Only expired OTP requests and expired verified_sessions are cleaned up.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.ws_cleanup_old_logs(retention_days integer DEFAULT 30)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  DELETE FROM public.otp_requests
  WHERE expires_at < timezone('utc'::text, now()) OR verified = true;

  DELETE FROM public.verified_sessions
  WHERE expires_at < timezone('utc'::text, now());
END;
$$;

REVOKE ALL ON FUNCTION public.ws_cleanup_old_logs(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ws_cleanup_old_logs(integer) TO service_role;

-- ============================================================================
-- 3. Protect AUDIT_LOGS_PURGED Control-Trail Rows at Database Trigger Level
-- ============================================================================
CREATE OR REPLACE FUNCTION public.ws_protect_purge_audit_trail()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.action = 'AUDIT_LOGS_PURGED' THEN
    RAISE EXCEPTION 'Protected audit purge control-trail records cannot be modified or deleted.';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_audit_purge_trail ON public.audit_logs;
CREATE TRIGGER trg_protect_audit_purge_trail
BEFORE UPDATE OR DELETE ON public.audit_logs
FOR EACH ROW
EXECUTE FUNCTION public.ws_protect_purge_audit_trail();

-- ============================================================================
-- 4. Atomic Administrative Audit Purge RPC (Protected Events & Fallbacks Exempt)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.ws_purge_audit_logs(
  p_actor TEXT,
  p_actor_id TEXT DEFAULT NULL,
  p_retention_days INTEGER DEFAULT 30,
  p_ip TEXT DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cutoff TIMESTAMPTZ;
  v_deleted_audit INTEGER := 0;
  v_deleted_otps INTEGER := 0;
  v_deleted_sessions INTEGER := 0;
BEGIN
  IF p_retention_days IS NULL OR p_retention_days < 0 OR p_retention_days > 3650 THEN
    RAISE EXCEPTION 'Invalid retention_days (%). Must be between 0 and 3650.', p_retention_days;
  END IF;

  IF p_retention_days = 0 THEN
    DELETE FROM public.audit_logs
    WHERE COALESCE(details->>'persistedVia', '') <> 'audit_log_fallback'
      AND action NOT IN (
        'LIFE_INSURANCE_PROPOSAL_SUBMITTED',
        'HEALTH_INSURANCE_PROPOSAL',
        'HEALTH_INSURANCE_PROPOSAL_RECEIVED',
        'BSE_STAR_MF_APPLICATION_SUBMITTED',
        'MUTUAL_FUNDS_ACCOUNT_SUBMITTED',
        'PARTICIPANT_SUBMISSION',
        'AUDIT_LOGS_PURGED'
      );
    GET DIAGNOSTICS v_deleted_audit = ROW_COUNT;

    DELETE FROM public.otp_requests WHERE true;
    GET DIAGNOSTICS v_deleted_otps = ROW_COUNT;

    DELETE FROM public.verified_sessions WHERE true;
    GET DIAGNOSTICS v_deleted_sessions = ROW_COUNT;
  ELSE
    v_cutoff := timezone('utc'::text, now()) - make_interval(days => p_retention_days);

    DELETE FROM public.audit_logs
    WHERE created_at < v_cutoff
      AND COALESCE(details->>'persistedVia', '') <> 'audit_log_fallback'
      AND action NOT IN (
        'LIFE_INSURANCE_PROPOSAL_SUBMITTED',
        'HEALTH_INSURANCE_PROPOSAL',
        'HEALTH_INSURANCE_PROPOSAL_RECEIVED',
        'BSE_STAR_MF_APPLICATION_SUBMITTED',
        'MUTUAL_FUNDS_ACCOUNT_SUBMITTED',
        'PARTICIPANT_SUBMISSION',
        'AUDIT_LOGS_PURGED'
      );
    GET DIAGNOSTICS v_deleted_audit = ROW_COUNT;

    DELETE FROM public.otp_requests
    WHERE expires_at < timezone('utc'::text, now()) OR verified = true;
    GET DIAGNOSTICS v_deleted_otps = ROW_COUNT;

    DELETE FROM public.verified_sessions
    WHERE expires_at < timezone('utc'::text, now());
    GET DIAGNOSTICS v_deleted_sessions = ROW_COUNT;
  END IF;

  INSERT INTO public.audit_logs (actor, actor_id, module, result, action, target_type, target_id, details, ip_address, user_agent)
  VALUES (
    COALESCE(p_actor, 'admin'),
    p_actor_id,
    'audit_logs',
    'success',
    'AUDIT_LOGS_PURGED',
    'system',
    p_actor_id,
    jsonb_build_object(
      'actorId', p_actor_id,
      'retentionDays', p_retention_days,
      'deletedAuditLogs', v_deleted_audit,
      'deletedOtps', v_deleted_otps,
      'deletedSessions', v_deleted_sessions,
      'transactional', true,
      'userAgent', LEFT(COALESCE(p_user_agent, ''), 200)
    ),
    p_ip,
    LEFT(COALESCE(p_user_agent, ''), 200)
  );

  RETURN jsonb_build_object(
    'deletedAuditLogs', v_deleted_audit,
    'deletedOtps', v_deleted_otps,
    'deletedSessions', v_deleted_sessions
  );
END;
$$;

REVOKE ALL ON FUNCTION public.ws_purge_audit_logs(TEXT, TEXT, INTEGER, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ws_purge_audit_logs(TEXT, TEXT, INTEGER, TEXT, TEXT) TO service_role;

-- ============================================================================
-- 5. Program Participants Schema Corrections (Idempotent)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.program_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  email TEXT NOT NULL,
  age INTEGER NOT NULL DEFAULT 0,
  occupation TEXT DEFAULT 'Salaried',
  interested_in TEXT[] NOT NULL DEFAULT '{}'::text[],
  interests JSONB DEFAULT '[]'::jsonb,
  consent_given BOOLEAN NOT NULL DEFAULT true,
  consent_text TEXT NOT NULL DEFAULT '',
  session_date TEXT DEFAULT '',
  status TEXT DEFAULT 'New',
  notes TEXT DEFAULT '',
  admin_notes TEXT DEFAULT '',
  followup_notes JSONB DEFAULT '[]'::jsonb,
  source TEXT DEFAULT 'Participant Form',
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.program_participants
  ADD COLUMN IF NOT EXISTS age INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS interested_in TEXT[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS consent_given BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS consent_text TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS session_date TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_program_participants_created_at
  ON public.program_participants (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_program_participants_status
  ON public.program_participants (status);
CREATE INDEX IF NOT EXISTS idx_program_participants_email
  ON public.program_participants (LOWER(email));

ALTER TABLE public.program_participants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.program_participants FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.program_participants TO service_role;

-- ============================================================================
-- 6. Enquiries Table & Schema Corrections (Idempotent)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ref_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  service TEXT NOT NULL,
  message TEXT DEFAULT '',
  source TEXT DEFAULT 'Website Contact',
  status TEXT DEFAULT 'New',
  email_status TEXT DEFAULT 'pending',
  email_error TEXT,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.enquiries
  ADD COLUMN IF NOT EXISTS email_status TEXT DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS email_error TEXT,
  ADD COLUMN IF NOT EXISTS ip_address TEXT,
  ADD COLUMN IF NOT EXISTS user_agent TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now());

CREATE INDEX IF NOT EXISTS idx_enquiries_created_at_desc ON public.enquiries (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enquiries_status ON public.enquiries (status);
CREATE INDEX IF NOT EXISTS idx_enquiries_email_lower ON public.enquiries (LOWER(email));

ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.enquiries FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.enquiries TO service_role;

DROP POLICY IF EXISTS "Service role full access enquiries" ON public.enquiries;
CREATE POLICY "Service role full access enquiries"
  ON public.enquiries
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================================================
-- 7. Durable Distributed Admin Session Revocation (Hashed Keys Only)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.revoked_admin_sessions (
  revocation_key TEXT PRIMARY KEY,
  user_id UUID NULL,
  reason TEXT NOT NULL DEFAULT 'explicit_logout',
  revoked_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_revoked_admin_sessions_expires_at
  ON public.revoked_admin_sessions (expires_at);

ALTER TABLE public.revoked_admin_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.revoked_admin_sessions FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.revoked_admin_sessions TO service_role;

DROP POLICY IF EXISTS "Service role full access revoked_admin_sessions" ON public.revoked_admin_sessions;
CREATE POLICY "Service role full access revoked_admin_sessions"
  ON public.revoked_admin_sessions
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.ws_cleanup_expired_revoked_sessions()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_deleted integer := 0;
BEGIN
  DELETE FROM public.revoked_admin_sessions
  WHERE expires_at < timezone('utc'::text, now());
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.ws_cleanup_expired_revoked_sessions() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ws_cleanup_expired_revoked_sessions() TO service_role;

-- ============================================================================
-- 8. Uniform RLS Lockdown & Service-Role Grants Across All Sensitive Tables
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
  sensitive_tables TEXT[] := ARRAY[
    'clients',
    'documents',
    'audit_logs',
    'otp_requests',
    'verified_sessions',
    'program_participants',
    'health_insurance_proposals',
    'life_insurance_proposals',
    'bse_star_mf_accounts',
    'enquiries',
    'revoked_admin_sessions'
  ];
BEGIN
  FOREACH tbl IN ARRAY sensitive_tables LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', tbl);
      EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', tbl);
    END IF;
  END LOOP;
END
$$;

-- ============================================================================
-- 9. Post-Migration Row Preservation & Security Integrity Assertions
-- ============================================================================
DO $$
DECLARE
  rec RECORD;
  v_pre_counts JSONB := COALESCE(NULLIF(current_setting('ws.pre_counts', true), '')::jsonb, '{}'::jsonb);
  post_count BIGINT;
  bad_grants INTEGER;
BEGIN
  FOR rec IN SELECT key AS table_name, value::bigint AS row_count FROM jsonb_each_text(v_pre_counts) LOOP
    EXECUTE format('SELECT count(*) FROM public.%I', rec.table_name) INTO post_count;
    IF post_count < rec.row_count THEN
      RAISE EXCEPTION 'ABORT & ROLLBACK: Row count decreased on public.% (before=%, after=%).', rec.table_name, rec.row_count, post_count;
    END IF;
  END LOOP;

  SELECT count(*) INTO bad_grants
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public'
    AND grantee IN ('anon', 'authenticated')
    AND table_name IN (
      'clients', 'documents', 'audit_logs', 'otp_requests', 'verified_sessions',
      'program_participants', 'health_insurance_proposals', 'life_insurance_proposals',
      'bse_star_mf_accounts', 'enquiries', 'revoked_admin_sessions'
    );

  IF bad_grants > 0 THEN
    RAISE EXCEPTION 'ABORT & ROLLBACK: Detected % unauthorized anon/authenticated grants on sensitive tables.', bad_grants;
  END IF;

  IF to_regclass('public.enquiries') IS NULL OR to_regclass('public.revoked_admin_sessions') IS NULL THEN
    RAISE EXCEPTION 'ABORT & ROLLBACK: Required new tables enquiries or revoked_admin_sessions are missing.';
  END IF;
END
$$;

COMMIT;
