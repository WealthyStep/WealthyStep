-- Wealthy Step — Durable Distributed Admin Session Revocation
-- Purpose: Persist hashed session revocations in Supabase Postgres so logged-out
-- admin sessions remain invalid across all Vercel serverless instances, restarts,
-- and deployments, and cannot be reactivated via /api/admin/refresh/.
-- Note: Stores only SHA-256 digests (never raw access or refresh tokens).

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

-- Strict privilege lockdown: only service_role (server-side API routes) may read/write.
REVOKE ALL ON TABLE public.revoked_admin_sessions FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.revoked_admin_sessions TO service_role;

-- Safe cleanup helper for expired revocation markers (never touches audit_logs)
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
