-- Wealthy Step — P0 Incident Remediation: Audit Integrity, Retention Safety & RLS Hardening
-- Safe, idempotent migration: preserves 100% of existing business records and audit history.
-- Rollback note: New audit_logs columns are nullable/defaulted; ws_cleanup_old_logs can be restored from sql/schema.sql.

-- 1. Enrich audit_logs schema for enterprise-grade tracking (non-destructive)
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

-- 2. Replace ws_cleanup_old_logs so it NEVER deletes audit_logs automatically
-- Only expired OTP requests and expired verified sessions are cleaned up.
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

-- 2b. Protect AUDIT_LOGS_PURGED control-trail rows from any UPDATE or DELETE at the DB level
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

-- 2c. Atomic administrative purge RPC (deletes non-protected logs & inserts AUDIT_LOGS_PURGED in one transaction)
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

  INSERT INTO public.audit_logs (actor, action, target_type, target_id, details, ip_address)
  VALUES (
    COALESCE(p_actor, 'admin'),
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
    p_ip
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

-- 3. Ensure strict RLS & revoke anon/authenticated privileges on all sensitive tables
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
    'bse_star_mf_accounts'
  ];
BEGIN
  FOREACH tbl IN ARRAY sensitive_tables LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', tbl);
    END IF;
  END LOOP;
END
$$;
