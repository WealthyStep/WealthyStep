-- Wealthy Step — Ensure program_participants has all application columns (idempotent)
ALTER TABLE public.program_participants
  ADD COLUMN IF NOT EXISTS age INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS interested_in TEXT[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS consent_given BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS consent_text TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS session_date TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_program_participants_created_at
  ON public.program_participants(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_program_participants_status
  ON public.program_participants(status);
CREATE INDEX IF NOT EXISTS idx_program_participants_email
  ON public.program_participants(LOWER(email));
