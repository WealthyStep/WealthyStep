-- Wealthy Step — Enquiries Table Schema & RLS Hardening
-- Migration: 20261223000003_enquiries_schema.sql
-- Derives schema directly from app/api/chatbot/submit/route.ts requirements.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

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

ALTER TABLE public.enquiries ADD COLUMN IF NOT EXISTS email_status TEXT DEFAULT 'pending';
ALTER TABLE public.enquiries ADD COLUMN IF NOT EXISTS email_error TEXT;
ALTER TABLE public.enquiries ADD COLUMN IF NOT EXISTS ip_address TEXT;
ALTER TABLE public.enquiries ADD COLUMN IF NOT EXISTS user_agent TEXT;
ALTER TABLE public.enquiries ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now());

CREATE INDEX IF NOT EXISTS idx_enquiries_created_at_desc ON public.enquiries (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enquiries_status ON public.enquiries (status);
CREATE INDEX IF NOT EXISTS idx_enquiries_email_lower ON public.enquiries (LOWER(email));

ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.enquiries FROM anon, authenticated;

DROP POLICY IF EXISTS "Service role full access enquiries" ON public.enquiries;
CREATE POLICY "Service role full access enquiries"
  ON public.enquiries
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
