import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseServer } from "@/lib/supabase-server";
import { recordAuditLog, extractRequestMetadata } from "@/lib/audit";
import { maskAadhaar, maskBankAccount, maskPan } from "@/lib/pii-mask";
import { validateBseStarAccountOpening } from "@/lib/bse-star-validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.authenticated) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("q") || "").trim();
    const safeQuery = query.replace(/[,()\\]/g, "");
    const status = (searchParams.get("status") || "").trim();
    const isKycDone = (searchParams.get("isKycDone") || "").trim();
    const isFullExport = searchParams.get("export") === "1";

    const minimizeListItem = (a: any) =>
      isFullExport
        ? a
        : {
            ...a,
            pan_number: maskPan(a.pan_number),
            aadhar_number: maskAadhaar(a.aadhar_number),
            account_number: maskBankAccount(a.account_number),
            pii_masked: true,
          };

    let dbQuery = supabaseServer
      .from("bse_star_mf_accounts")
      .select("*")
      .order("created_at", { ascending: false });

    if (status && status !== "ALL") {
      dbQuery = dbQuery.eq("status", status);
    }
    if (isKycDone && isKycDone !== "ALL") {
      dbQuery = dbQuery.eq("is_kyc_done", isKycDone);
    }
    if (safeQuery) {
      dbQuery = dbQuery.or(
        `full_name.ilike.%${safeQuery}%,email.ilike.%${safeQuery}%,mobile.ilike.%${safeQuery}%,pan_number.ilike.%${safeQuery}%,account_number.ilike.%${safeQuery}%`
      );
    }

    const [{ data: accounts, error }, { data: auditRows }] = await Promise.all([
      dbQuery,
      supabaseServer
        .from("audit_logs")
        .select("*")
        .in("action", ["MUTUAL_FUNDS_ACCOUNT_SUBMITTED", "BSE_STAR_MF_APPLICATION_SUBMITTED"])
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    if (error) {
      // Seamless Fail-Safe if bse_star_mf_accounts table has not yet been executed in Supabase
      if (
        error.code === "PGRST205" ||
        error.code === "42P01" ||
        error.message?.includes("schema cache") ||
        error.message?.includes("does not exist")
      ) {
        const fallbackAccounts = (auditRows || []).map((row: any) => ({
          id: row.target_id || row.id,
          full_name: row.details?.fullName || row.details?.full_name || "Applicant",
          mobile: row.details?.mobile || "",
          email: row.details?.email || "",
          dob: row.details?.dob || "",
          place_of_birth: row.details?.placeOfBirth || row.details?.place_of_birth || "",
          occupation: row.details?.occupation || "Salaried",
          present_address: row.details?.presentAddress || row.details?.present_address || "",
          permanent_address: row.details?.permanentAddress || row.details?.permanent_address || "",
          marital_status: row.details?.maritalStatus || row.details?.marital_status || "Single",
          marriage_date: row.details?.marriageDate || row.details?.marriage_date || "",
          blood_group: row.details?.bloodGroup || row.details?.blood_group || "",
          is_kyc_done: row.details?.isKycDone || row.details?.is_kyc_done || "No",
          aadhar_number: row.details?.aadharNumber || row.details?.aadhar_number || "",
          pan_number: row.details?.panNumber || row.details?.pan || row.details?.pan_number || "",
          aadhar_files: row.details?.aadharFiles || row.details?.aadhar_files || [],
          pan_files: row.details?.panFiles || row.details?.pan_files || [],
          bank_files: row.details?.bankFiles || row.details?.bank_files || [],
          account_holder_name: row.details?.accountHolderName || row.details?.account_holder_name || "",
          bank_name: row.details?.bankName || row.details?.bank_name || "",
          bank_branch: row.details?.bankBranch || row.details?.bank_branch || "",
          bank_address: row.details?.bankAddress || row.details?.bank_address || "",
          account_number: row.details?.accountNumber || "",
          account_type: row.details?.accountType || row.details?.account_type || "Savings",
          bank_city: row.details?.bankCity || row.details?.bank_city || "",
          pin_code: row.details?.pinCode || row.details?.pin_code || "",
          micr_code: row.details?.micrCode || row.details?.micr_code || "",
          ifsc_code: row.details?.ifscCode || row.details?.ifsc_code || "",
          nominees_count: row.details?.nomineesCount || row.details?.nominees_count || 1,
          nominees: row.details?.nominees || [],
          client_note: row.details?.clientNote || row.details?.client_note || "",
          declaration_accepted: true,
          status: row.details?.status || "New",
          priority: row.details?.priority || "Medium",
          admin_notes: row.details?.admin_notes || "",
          followup_notes: row.details?.followup_notes || [],
          source: row.details?.source || "Mutual Funds Form (Fallback)",
          ip_address: row.ip_address || "unknown",
          user_agent: "",
          created_at: row.created_at,
          updated_at: row.created_at,
        }));

        let filtered = fallbackAccounts;
        if (status && status !== "ALL") {
          filtered = filtered.filter((a: any) => a.status === status);
        }
        if (isKycDone && isKycDone !== "ALL") {
          filtered = filtered.filter((a: any) => a.is_kyc_done === isKycDone);
        }
        if (query) {
          const qLower = query.toLowerCase();
          filtered = filtered.filter(
            (a: any) =>
              a.full_name?.toLowerCase().includes(qLower) ||
              a.email?.toLowerCase().includes(qLower) ||
              a.mobile?.includes(query) ||
              a.pan_number?.toLowerCase().includes(qLower) ||
              a.account_number?.includes(query)
          );
        }

        if (isFullExport) {
          const meta = extractRequestMetadata(request);
          await recordAuditLog({
            actor: auth.user.email || "admin",
            actorId: auth.user.id,
            action: "MUTUAL_FUND_LIST_EXPORTED",
            targetType: "bse_star_mf_account",
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
            details: { count: filtered.length, source: "audit_fallback" },
          });
        }

        return NextResponse.json({
          accounts: filtered.map(minimizeListItem),
          total: filtered.length,
          source: "audit_fallback",
        });
      }

      console.error("GET /api/admin/mutual-fund-accounts db query error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const primaryAccounts = accounts || [];
    let mergedAccounts = primaryAccounts;

    try {
      if (auditRows && auditRows.length > 0) {
        const auditHolderByTarget = new Map<string, string>();
        for (const r of auditRows) {
          const holder = r.details?.accountHolderName || r.details?.account_holder_name;
          if (r.target_id && holder) auditHolderByTarget.set(r.target_id, holder);
        }
        mergedAccounts = primaryAccounts.map((a: any) => ({
          ...a,
          account_holder_name: a.account_holder_name || auditHolderByTarget.get(a.id) || "",
        }));

        const primaryIds = new Set(primaryAccounts.map((a: any) => a.id));
        const fallbackRows = auditRows
          .filter((row: any) => row.details?.persistedVia === "audit_log_fallback" && !primaryIds.has(row.target_id || row.id))
          .map((row: any) => ({
            id: row.target_id || row.id,
            full_name: row.details?.fullName || row.details?.full_name || "Applicant",
            mobile: row.details?.mobile || "",
            email: row.details?.email || "",
            dob: row.details?.dob || "",
            place_of_birth: row.details?.placeOfBirth || row.details?.place_of_birth || "",
            occupation: row.details?.occupation || "Salaried",
            present_address: row.details?.presentAddress || row.details?.present_address || "",
            permanent_address: row.details?.permanentAddress || row.details?.permanent_address || "",
            marital_status: row.details?.maritalStatus || row.details?.marital_status || "Single",
            marriage_date: row.details?.marriageDate || row.details?.marriage_date || "",
            blood_group: row.details?.bloodGroup || row.details?.blood_group || "",
            is_kyc_done: row.details?.isKycDone || row.details?.is_kyc_done || "No",
            aadhar_number: row.details?.aadharNumber || row.details?.aadhar_number || "",
            pan_number: row.details?.panNumber || row.details?.pan || row.details?.pan_number || "",
            aadhar_files: row.details?.aadharFiles || row.details?.aadhar_files || [],
            pan_files: row.details?.panFiles || row.details?.pan_files || [],
            bank_files: row.details?.bankFiles || row.details?.bank_files || [],
            account_holder_name: row.details?.accountHolderName || row.details?.account_holder_name || "",
            bank_name: row.details?.bankName || row.details?.bank_name || "",
            bank_branch: row.details?.bankBranch || row.details?.bank_branch || "",
            bank_address: row.details?.bankAddress || row.details?.bank_address || "",
            account_number: row.details?.accountNumber || "",
            account_type: row.details?.accountType || row.details?.account_type || "Savings",
            bank_city: row.details?.bankCity || row.details?.bank_city || "",
            pin_code: row.details?.pinCode || row.details?.pin_code || "",
            micr_code: row.details?.micrCode || row.details?.micr_code || "",
            ifsc_code: row.details?.ifscCode || row.details?.ifsc_code || "",
            nominees_count: row.details?.nomineesCount || row.details?.nominees_count || 1,
            nominees: row.details?.nominees || [],
            client_note: row.details?.clientNote || row.details?.client_note || "",
            declaration_accepted: true,
            status: row.details?.status || "New",
            priority: row.details?.priority || "Medium",
            admin_notes: row.details?.admin_notes || "",
            followup_notes: row.details?.followup_notes || [],
            source: row.details?.source || "Mutual Funds Form (Fallback)",
            ip_address: row.ip_address || "unknown",
            user_agent: "",
            created_at: row.created_at,
            updated_at: row.created_at,
          }))
          .filter((a: any) => {
            if (status && status !== "ALL" && a.status !== status) return false;
            if (isKycDone && isKycDone !== "ALL" && a.is_kyc_done !== isKycDone) return false;
            if (safeQuery) {
              const qLower = safeQuery.toLowerCase();
              return (
                a.full_name?.toLowerCase().includes(qLower) ||
                a.email?.toLowerCase().includes(qLower) ||
                a.mobile?.includes(safeQuery) ||
                a.pan_number?.toLowerCase().includes(qLower) ||
                a.account_number?.includes(safeQuery)
              );
            }
            return true;
          });

        if (fallbackRows.length > 0) {
          mergedAccounts = [...primaryAccounts, ...fallbackRows].sort(
            (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          );
        }
      }
    } catch {}

    if (isFullExport) {
      const meta = extractRequestMetadata(request);
      await recordAuditLog({
        actor: auth.user.email || "admin",
        actorId: auth.user.id,
        action: "MUTUAL_FUND_LIST_EXPORTED",
        targetType: "bse_star_mf_account",
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        details: { count: mergedAccounts.length, source: mergedAccounts.length > primaryAccounts.length ? "primary_with_audit_fallback" : "primary_db" },
      });
    }

    return NextResponse.json({
      accounts: mergedAccounts.map(minimizeListItem),
      total: mergedAccounts.length,
      source: mergedAccounts.length > primaryAccounts.length ? "primary_with_audit_fallback" : "primary_db",
    });
  } catch (err: any) {
    console.error("GET /api/admin/mutual-fund-accounts error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.authenticated) return auth.response;

  const ipAddress =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  try {
    const body = await request.json();
    const itemsToProcess = Array.isArray(body) ? body : [body];
    const insertedRows: any[] = [];
    const errors: any[] = [];

    const submissionTime = new Date().toISOString();

    for (let i = 0; i < itemsToProcess.length; i++) {
      const raw = itemsToProcess[i];
      const validation = validateBseStarAccountOpening(raw);

      if (!validation.isValid) {
        errors.push({ index: i, errors: validation.errors });
        continue;
      }

      const { sanitized } = validation;

      try {
        const { data: inserted, error: dbErr } = await supabaseServer
          .from("bse_star_mf_accounts")
          .insert({
            full_name: sanitized.fullName,
            mobile: sanitized.mobile,
            email: sanitized.email,
            dob: sanitized.dob,
            place_of_birth: sanitized.placeOfBirth,
            occupation: sanitized.occupation,
            present_address: sanitized.presentAddress,
            permanent_address: sanitized.permanentAddress,
            marital_status: sanitized.maritalStatus,
            marriage_date: sanitized.marriageDate || "",
            blood_group: sanitized.bloodGroup || "",
            is_kyc_done: sanitized.isKycDone,
            aadhar_number: sanitized.aadharNumber,
            pan_number: sanitized.panNumber,
            aadhar_files: sanitized.aadharFiles || [],
            pan_files: sanitized.panFiles || [],
            bank_files: sanitized.bankFiles || [],
            bank_name: sanitized.bankName,
            bank_branch: sanitized.bankBranch,
            bank_address: sanitized.bankAddress || "",
            account_number: sanitized.accountNumber,
            account_type: sanitized.accountType,
            bank_city: sanitized.bankCity,
            pin_code: sanitized.pinCode,
            micr_code: sanitized.micrCode || "",
            ifsc_code: sanitized.ifscCode,
            nominees_count: sanitized.nomineesCount,
            nominees: sanitized.nominees || [],
            client_note: sanitized.clientNote || "",
            declaration_accepted: sanitized.declarationAccepted,
            status: raw.status || "New",
            priority: raw.priority || "Medium",
            admin_notes: raw.admin_notes || "",
            followup_notes: raw.followup_notes || [],
            source: raw.source || "Admin Import",
            ip_address: ipAddress,
            created_at: raw.created_at || submissionTime,
            updated_at: submissionTime,
          })
          .select("id")
          .single();

        if (dbErr) {
          errors.push({ index: i, error: dbErr.message });
        } else if (inserted) {
          insertedRows.push(inserted);
        }
      } catch (err: any) {
        errors.push({ index: i, error: err?.message || "Insert failed" });
      }
    }

    await recordAuditLog({
      actor: auth.user.email || "admin",
      action: "MUTUAL_FUNDS_ACCOUNTS_IMPORTED",
      targetType: "mutual_fund_accounts",
      details: {
        totalReceived: itemsToProcess.length,
        successfulInserts: insertedRows.length,
        failedCount: errors.length,
      },
      ipAddress,
    });

    return NextResponse.json({
      success: true,
      importedCount: insertedRows.length,
      failedCount: errors.length,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (err: any) {
    console.error("POST /api/admin/mutual-fund-accounts error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

