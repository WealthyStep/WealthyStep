-- Wealthy Step — Non-Destructive Audit-Log Fallback Recovery Migration
-- Purpose: Ensure authoritative business tables exist and safely backfill any customer records
-- that were written solely to audit_logs (persistedVia = 'audit_log_fallback') without deleting
-- any audit_logs rows or resurrecting records with a subsequent *_DELETED audit event.

-- 1. Ensure program_participants table exists (if previously unprovisioned)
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

ALTER TABLE public.program_participants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.program_participants FROM anon, authenticated;

-- 2. Backfill Life Insurance fallback records into public.life_insurance_proposals (idempotent)
INSERT INTO public.life_insurance_proposals (
  id, proposal_ref, full_name, proposer_email, proposer_mobile, marital_status, dob, qualification,
  height, weight, mother_full_name, father_full_name, employment_type,
  has_existing_policies, existing_coverage, current_address,
  company_name, designation, company_email, industry, annual_income,
  has_pre_existing_illness, pre_existing_details, is_smoker, is_drinker, chews_tobacco,
  nominee_name, is_nominee_minor, nominee_relation, nominee_dob, nominee_address_option,
  nominee_address, nominee_mobile, nominee_email,
  nominee_bank_name, nominee_bank_account_name, nominee_bank_ifsc,
  nominee_bank_account_number, nominee_bank_account_type,
  aadhar_number, pan_number, proposer_bank_name, proposer_bank_account_number,
  proposer_bank_ifsc, proposer_bank_branch, proposer_bank_account_name,
  aadhar_files, pan_files, selfie_files, cheque_files, company_id_files, payslip_files, other_files,
  client_notes, status, notes, consent_contact_accepted, consent_disclosure_accepted, ip_address, created_at, updated_at
)
SELECT
  CASE
    WHEN a.target_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN a.target_id::uuid
    ELSE a.id
  END,
  COALESCE(NULLIF(a.target_id, ''), a.id::text),
  COALESCE(a.details->>'fullName', a.details->>'full_name', 'Applicant'),
  COALESCE(a.details->>'proposerEmail', a.details->>'proposer_email', ''),
  COALESCE(a.details->>'proposerMobile', a.details->>'proposer_mobile', ''),
  COALESCE(a.details->>'maritalStatus', a.details->>'marital_status', 'Single'),
  CASE
    WHEN COALESCE(a.details->>'dob', '') ~ '^\d{4}-\d{2}-\d{2}$'
    THEN (a.details->>'dob')::date
    ELSE '1900-01-01'::date
  END,
  COALESCE(a.details->>'qualification', 'Graduate'),
  COALESCE(a.details->>'height', ''),
  COALESCE(NULLIF(a.details->>'weight', '')::numeric, 0),
  COALESCE(a.details->>'motherFullName', a.details->>'mother_full_name', ''),
  COALESCE(a.details->>'fatherFullName', a.details->>'father_full_name', ''),
  COALESCE(a.details->>'employmentType', a.details->>'employment_type', 'Salaried Employee'),
  COALESCE((a.details->>'hasExistingPolicies')::boolean, (a.details->>'has_existing_policies')::boolean, false),
  COALESCE(a.details->>'existingCoverage', a.details->>'existing_coverage', '0'),
  COALESCE(a.details->>'currentAddress', a.details->>'current_address', ''),
  COALESCE(a.details->>'companyName', a.details->>'company_name', ''),
  COALESCE(a.details->>'designation', ''),
  COALESCE(a.details->>'companyEmail', a.details->>'company_email', ''),
  COALESCE(a.details->>'industry', ''),
  COALESCE(a.details->>'annualIncome', a.details->>'annual_income', ''),
  COALESCE((a.details->>'hasPreExistingIllness')::boolean, (a.details->>'has_pre_existing_illness')::boolean, false),
  COALESCE(a.details->>'preExistingDetails', a.details->>'pre_existing_details', ''),
  COALESCE((a.details->>'isSmoker')::boolean, (a.details->>'is_smoker')::boolean, false),
  COALESCE((a.details->>'isDrinker')::boolean, (a.details->>'is_drinker')::boolean, false),
  COALESCE((a.details->>'chewsTobacco')::boolean, (a.details->>'chews_tobacco')::boolean, false),
  COALESCE(a.details->>'nomineeName', a.details->>'nominee_name', ''),
  COALESCE((a.details->>'isNomineeMinor')::boolean, (a.details->>'is_nominee_minor')::boolean, false),
  COALESCE(a.details->>'nomineeRelation', a.details->>'nominee_relation', 'Spouse'),
  CASE
    WHEN COALESCE(a.details->>'nomineeDob', a.details->>'nominee_dob', '') ~ '^\d{4}-\d{2}-\d{2}$'
    THEN COALESCE(a.details->>'nomineeDob', a.details->>'nominee_dob')::date
    ELSE '1900-01-01'::date
  END,
  COALESCE(a.details->>'nomineeAddressOption', a.details->>'nominee_address_option', 'Same as Insured person address'),
  COALESCE(a.details->>'nomineeAddress', a.details->>'nominee_address', ''),
  COALESCE(a.details->>'nomineeMobile', a.details->>'nominee_mobile', ''),
  COALESCE(a.details->>'nomineeEmail', a.details->>'nominee_email', ''),
  COALESCE(a.details->>'nomineeBankName', a.details->>'nominee_bank_name', ''),
  COALESCE(a.details->>'nomineeBankAccountName', a.details->>'nominee_bank_account_name', ''),
  COALESCE(a.details->>'nomineeBankIfsc', a.details->>'nominee_bank_ifsc', ''),
  COALESCE(a.details->>'nomineeBankAccountNumber', a.details->>'nominee_bank_account_number', ''),
  COALESCE(a.details->>'nomineeBankAccountType', a.details->>'nominee_bank_account_type', 'Savings'),
  COALESCE(a.details->>'aadharNumber', a.details->>'aadhar_number', ''),
  COALESCE(a.details->>'panNumber', a.details->>'pan_number', ''),
  COALESCE(a.details->>'proposerBankName', a.details->>'proposer_bank_name', ''),
  COALESCE(a.details->>'proposerBankAccountNumber', a.details->>'proposer_bank_account_number', ''),
  COALESCE(a.details->>'proposerBankIfsc', a.details->>'proposer_bank_ifsc', ''),
  COALESCE(a.details->>'proposerBankBranch', a.details->>'proposer_bank_branch', ''),
  COALESCE(a.details->>'proposerBankAccountName', a.details->>'proposer_bank_account_name', ''),
  COALESCE(a.details->'aadharFiles', a.details->'aadhar_files', '[]'::jsonb),
  COALESCE(a.details->'panFiles', a.details->'pan_files', '[]'::jsonb),
  COALESCE(a.details->'selfieFiles', a.details->'selfie_files', '[]'::jsonb),
  COALESCE(a.details->'chequeFiles', a.details->'cheque_files', '[]'::jsonb),
  COALESCE(a.details->'companyIdFiles', a.details->'company_id_files', '[]'::jsonb),
  COALESCE(a.details->'payslipFiles', a.details->'payslip_files', '[]'::jsonb),
  COALESCE(a.details->'otherFiles', a.details->'other_files', '[]'::jsonb),
  COALESCE(a.details->>'clientNotes', a.details->>'client_notes', ''),
  CASE LOWER(COALESCE(a.details->>'status', 'new'))
    WHEN 'new' THEN 'new'
    WHEN 'in progress' THEN 'in_progress'
    WHEN 'in_progress' THEN 'in_progress'
    WHEN 'under review' THEN 'under_review'
    WHEN 'under_review' THEN 'under_review'
    WHEN 'medical scheduled' THEN 'medical_pending'
    WHEN 'medical_pending' THEN 'medical_pending'
    WHEN 'policy issued' THEN 'policy_issued'
    WHEN 'policy_issued' THEN 'policy_issued'
    WHEN 'follow-up needed' THEN 'follow_up_needed'
    WHEN 'follow_up_needed' THEN 'follow_up_needed'
    WHEN 'rejected' THEN 'rejected'
    ELSE 'new'
  END,
  CASE
    WHEN jsonb_typeof(a.details->'followup_notes') = 'array' THEN a.details->'followup_notes'
    WHEN jsonb_typeof(a.details->'notes') IN ('array', 'object') THEN a.details->'notes'
    WHEN NULLIF(a.details->>'admin_notes', '') IS NOT NULL THEN jsonb_build_array(a.details->>'admin_notes')
    WHEN NULLIF(a.details->>'notes', '') IS NOT NULL THEN jsonb_build_array(a.details->>'notes')
    ELSE '[]'::jsonb
  END,
  true,
  true,
  a.ip_address,
  a.created_at,
  a.created_at
FROM public.audit_logs a
WHERE a.action = 'LIFE_INSURANCE_PROPOSAL_SUBMITTED'
  AND a.details->>'persistedVia' = 'audit_log_fallback'
  AND NOT EXISTS (
    SELECT 1 FROM public.audit_logs d
    WHERE d.target_id = COALESCE(NULLIF(a.target_id, ''), a.id::text)
      AND d.action = 'LIFE_INSURANCE_PROPOSAL_DELETED'
  )
ON CONFLICT (id) DO NOTHING;

-- 3. Backfill Mutual Fund / BSE Star fallback records into public.bse_star_mf_accounts (idempotent)
INSERT INTO public.bse_star_mf_accounts (
  id, full_name, mobile, email, dob, place_of_birth, occupation,
  present_address, permanent_address, marital_status, marriage_date, blood_group,
  is_kyc_done, aadhar_number, pan_number, aadhar_files, pan_files, bank_files,
  bank_name, bank_branch, bank_address, account_number, account_type,
  bank_city, pin_code, micr_code, ifsc_code, nominees_count, nominees,
  client_note, declaration_accepted, status, priority, admin_notes, followup_notes, source, ip_address, created_at, updated_at
)
SELECT
  CASE
    WHEN a.target_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN a.target_id::uuid
    ELSE a.id
  END,
  COALESCE(a.details->>'fullName', a.details->>'full_name', 'Applicant'),
  COALESCE(a.details->>'mobile', ''),
  COALESCE(a.details->>'email', ''),
  COALESCE(a.details->>'dob', ''),
  COALESCE(a.details->>'placeOfBirth', a.details->>'place_of_birth', ''),
  COALESCE(a.details->>'occupation', 'Salaried'),
  COALESCE(a.details->>'presentAddress', a.details->>'present_address', ''),
  COALESCE(a.details->>'permanentAddress', a.details->>'permanent_address', ''),
  COALESCE(a.details->>'maritalStatus', a.details->>'marital_status', 'Single'),
  COALESCE(a.details->>'marriageDate', a.details->>'marriage_date', ''),
  COALESCE(a.details->>'bloodGroup', a.details->>'blood_group', ''),
  COALESCE(a.details->>'isKycDone', a.details->>'is_kyc_done', 'No'),
  COALESCE(a.details->>'aadharNumber', a.details->>'aadhar_number', ''),
  COALESCE(a.details->>'panNumber', a.details->>'pan', a.details->>'pan_number', ''),
  COALESCE(a.details->'aadharFiles', a.details->'aadhar_files', '[]'::jsonb),
  COALESCE(a.details->'panFiles', a.details->'pan_files', '[]'::jsonb),
  COALESCE(a.details->'bankFiles', a.details->'bank_files', '[]'::jsonb),
  COALESCE(a.details->>'bankName', a.details->>'bank_name', ''),
  COALESCE(a.details->>'bankBranch', a.details->>'bank_branch', ''),
  COALESCE(a.details->>'bankAddress', a.details->>'bank_address', ''),
  COALESCE(a.details->>'accountNumber', ''),
  COALESCE(a.details->>'accountType', a.details->>'account_type', 'Savings'),
  COALESCE(a.details->>'bankCity', a.details->>'bank_city', ''),
  COALESCE(a.details->>'pinCode', a.details->>'pin_code', ''),
  COALESCE(a.details->>'micrCode', a.details->>'micr_code', ''),
  COALESCE(a.details->>'ifscCode', a.details->>'ifsc_code', ''),
  COALESCE(NULLIF(a.details->>'nomineesCount', '')::integer, NULLIF(a.details->>'nominees_count', '')::integer, 1),
  COALESCE(a.details->'nominees', '[]'::jsonb),
  COALESCE(a.details->>'clientNote', a.details->>'client_note', ''),
  true,
  COALESCE(a.details->>'status', 'New'),
  COALESCE(a.details->>'priority', 'Medium'),
  COALESCE(a.details->>'admin_notes', ''),
  COALESCE(a.details->'followup_notes', '[]'::jsonb),
  'Mutual Funds Form (Recovered from Audit Fallback)',
  a.ip_address,
  a.created_at,
  a.created_at
FROM public.audit_logs a
WHERE a.action IN ('BSE_STAR_MF_APPLICATION_SUBMITTED', 'MUTUAL_FUNDS_ACCOUNT_SUBMITTED')
  AND a.details->>'persistedVia' = 'audit_log_fallback'
  AND NOT EXISTS (
    SELECT 1 FROM public.audit_logs d
    WHERE d.target_id = COALESCE(NULLIF(a.target_id, ''), a.id::text)
      AND d.action = 'MUTUAL_FUNDS_ACCOUNT_DELETED'
  )
ON CONFLICT (id) DO NOTHING;

-- 4. Backfill Participant fallback records into public.program_participants (for UUID ids, idempotent)
INSERT INTO public.program_participants (
  id, name, mobile, email, occupation, interests, status, admin_notes, followup_notes, source, ip_address, created_at, updated_at
)
SELECT
  a.id,
  COALESCE(a.details->>'name', 'Participant'),
  COALESCE(a.details->>'mobile', ''),
  COALESCE(a.details->>'email', ''),
  COALESCE(a.details->>'occupation', 'Salaried'),
  COALESCE(a.details->'interests', '[]'::jsonb),
  COALESCE(a.details->>'status', 'New'),
  COALESCE(a.details->>'admin_notes', ''),
  COALESCE(a.details->'followup_notes', '[]'::jsonb),
  'Participant Form (Recovered from Audit Fallback)',
  a.ip_address,
  a.created_at,
  a.created_at
FROM public.audit_logs a
WHERE a.action = 'PARTICIPANT_SUBMISSION'
  AND NOT EXISTS (
    SELECT 1 FROM public.audit_logs d
    WHERE d.target_id = a.id::text
      AND d.action = 'PROGRAM_PARTICIPANT_DELETED'
  )
ON CONFLICT (id) DO NOTHING;

-- 5. Backfill Health Insurance fallback records into public.health_insurance_proposals (idempotent)
INSERT INTO public.health_insurance_proposals (
  id, proposer_name, proposer_pan, proposer_dob, proposer_aadhar,
  proposer_mobile, proposer_email, proposer_address,
  employment_status, corporate_email,
  policy_type, adults_count, kids_count, members,
  insured_email, insured_mobile,
  has_pre_existing_illness, pre_existing_details,
  has_tobacco_alcohol_habits, habits_details, current_address,
  nominee_name, nominee_dob, nominee_relation, nominee_address,
  nominee_mobile, nominee_email,
  nominee_bank_name, nominee_bank_account_name, nominee_bank_ifsc,
  nominee_bank_account_number, nominee_bank_account_type,
  consent_contact_accepted, consent_disclosure_accepted,
  status, priority, notes, followup_notes, source, ip_address, created_at, updated_at
)
SELECT
  CASE
    WHEN a.target_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN a.target_id::uuid
    ELSE a.id
  END,
  COALESCE(a.details->>'proposerName', 'Applicant'),
  COALESCE(a.details->>'proposerPan', ''),
  COALESCE(a.details->>'proposerDob', ''),
  COALESCE(a.details->>'proposerAadhar', ''),
  COALESCE(a.details->>'proposerMobile', ''),
  COALESCE(a.details->>'proposerEmail', ''),
  COALESCE(a.details->>'proposerAddress', ''),
  COALESCE(a.details->>'employmentStatus', 'Salaried'),
  COALESCE(a.details->>'corporateEmail', ''),
  COALESCE(a.details->>'policyType', 'New Policy'),
  COALESCE(NULLIF(a.details->>'adultsCount', '')::integer, 1),
  COALESCE(NULLIF(a.details->>'kidsCount', '')::integer, 0),
  COALESCE(a.details->'members', '[]'::jsonb),
  COALESCE(a.details->>'insuredEmail', ''),
  COALESCE(a.details->>'insuredMobile', ''),
  COALESCE((a.details->>'hasPreExistingIllness')::boolean, false),
  COALESCE(a.details->>'preExistingDetails', ''),
  COALESCE((a.details->>'hasTobaccoAlcoholHabits')::boolean, false),
  COALESCE(a.details->>'habitsDetails', ''),
  COALESCE(a.details->>'currentAddress', ''),
  COALESCE(a.details->>'nomineeName', ''),
  COALESCE(a.details->>'nomineeDob', ''),
  COALESCE(a.details->>'nomineeRelation', ''),
  COALESCE(a.details->>'finalNomineeAddress', ''),
  COALESCE(a.details->>'nomineeMobile', ''),
  COALESCE(a.details->>'nomineeEmail', ''),
  COALESCE(a.details->>'nomineeBankName', ''),
  COALESCE(a.details->>'nomineeBankAccountName', ''),
  COALESCE(a.details->>'nomineeBankIfsc', ''),
  COALESCE(a.details->>'nomineeBankAccountNumber', ''),
  COALESCE(a.details->>'nomineeBankAccountType', 'Savings'),
  true,
  true,
  COALESCE(a.details->>'status', 'New'),
  COALESCE(a.details->>'priority', 'Medium'),
  COALESCE(a.details->>'notes', ''),
  COALESCE(a.details->'followup_notes', '[]'::jsonb),
  'Health Insurance Form (Recovered from Audit Fallback)',
  a.ip_address,
  a.created_at,
  a.created_at
FROM public.audit_logs a
WHERE a.action IN ('HEALTH_INSURANCE_PROPOSAL', 'HEALTH_INSURANCE_PROPOSAL_RECEIVED')
  AND NOT EXISTS (
    SELECT 1 FROM public.audit_logs d
    WHERE d.target_id = COALESCE(NULLIF(a.target_id, ''), a.id::text)
      AND d.action = 'HEALTH_INSURANCE_PROPOSAL_DELETED'
  )
ON CONFLICT (id) DO NOTHING;
