import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseServer } from "@/lib/supabase-server";
import { recordAuditLog, extractRequestMetadata } from "@/lib/audit";
import { maskAadhaar, maskBankAccount, maskPan } from "@/lib/pii-mask";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (!auth.authenticated) return auth.response;

  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const isReveal = searchParams.get("reveal") === "1";
    const isExport = searchParams.get("export") === "1";
    const includeSensitive = isReveal || isExport;

    const formatProposal = (p: any) =>
      includeSensitive
        ? { ...p, pii_masked: false }
        : {
            ...p,
            proposer_pan: maskPan(p.proposer_pan),
            proposer_aadhar: maskAadhaar(p.proposer_aadhar),
            nominee_bank_account_number: maskBankAccount(p.nominee_bank_account_number),
            pii_masked: true,
          };

    const auditAction = isReveal
      ? "HEALTH_INSURANCE_PII_REVEALED"
      : isExport
      ? "HEALTH_INSURANCE_RECORD_EXPORTED"
      : "HEALTH_INSURANCE_PROPOSAL_VIEWED";

    const auditDetails = isReveal
      ? { fieldsRevealed: ["proposer_pan", "proposer_aadhar", "nominee_bank_account_number"] }
      : isExport
      ? { format: "xlsx" }
      : undefined;

    const { data: proposal, error } = await supabaseServer
      .from("health_insurance_proposals")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !proposal) {
      // Fallback: check audit_logs for legacy/fallback proposals
      const { data: auditRows } = await supabaseServer
        .from("audit_logs")
        .select("*")
        .in("action", ["HEALTH_INSURANCE_PROPOSAL", "HEALTH_INSURANCE_PROPOSAL_RECEIVED"])
        .or(`target_id.eq.${id},id.eq.${id}`)
        .order("created_at", { ascending: false })
        .limit(1);

      const row = auditRows?.[0];
      if (row) {
        const fallbackProposal = {
          id: row.target_id || row.id,
          proposer_name: row.details?.proposerName || "Applicant",
          proposer_pan: row.details?.proposerPan || "",
          proposer_dob: row.details?.proposerDob || "",
          proposer_aadhar: row.details?.proposerAadhar || "",
          proposer_mobile: row.details?.proposerMobile || "",
          proposer_email: row.details?.proposerEmail || "",
          proposer_address: row.details?.proposerAddress || "",
          employment_status: row.details?.employmentStatus || "Salaried",
          company_name: row.details?.companyName || "",
          employment_id: row.details?.employmentId || "",
          corporate_email: row.details?.corporateEmail || "",
          policy_type: row.details?.policyType || "New Policy",
          adults_count: row.details?.adultsCount || 1,
          kids_count: row.details?.kidsCount || 0,
          members: row.details?.members || [],
          insured_email: row.details?.insuredEmail || "",
          insured_mobile: row.details?.insuredMobile || "",
          has_pre_existing_illness: Boolean(row.details?.hasPreExistingIllness),
          pre_existing_details: row.details?.preExistingDetails || "",
          has_tobacco_alcohol_habits: Boolean(row.details?.hasTobaccoAlcoholHabits),
          habits_details: row.details?.habitsDetails || "",
          current_address: row.details?.currentAddress || "",
          nominee_name: row.details?.nomineeName || "",
          nominee_dob: row.details?.nomineeDob || "",
          nominee_relation: row.details?.nomineeRelation || "",
          nominee_address: row.details?.finalNomineeAddress || "",
          nominee_mobile: row.details?.nomineeMobile || "",
          nominee_email: row.details?.nomineeEmail || "",
          nominee_bank_name: row.details?.nomineeBankName || "",
          nominee_bank_account_name: row.details?.nomineeBankAccountName || "",
          nominee_bank_ifsc: row.details?.nomineeBankIfsc || "",
          nominee_bank_account_number: row.details?.nomineeBankAccountNumber || "",
          nominee_bank_account_type: row.details?.nomineeBankAccountType || "Savings",
          status: row.details?.status || "New",
          priority: row.details?.priority || "Medium",
          notes: row.details?.notes || "",
          followup_notes: row.details?.followup_notes || [],
          source: row.details?.source || "Health Insurance Form (Fallback)",
          ip_address: row.ip_address,
          created_at: row.created_at,
          updated_at: row.created_at,
        };
        const meta = extractRequestMetadata(request);
        await recordAuditLog({
          actor: auth.user.email || "admin",
          actorId: auth.user.id,
          action: auditAction,
          targetType: "health_insurance_proposal",
          targetId: id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          details: auditDetails,
        });
        return NextResponse.json({ proposal: formatProposal(fallbackProposal) });
      }
      return NextResponse.json({ error: "Proposal not found" }, { status: 404 });
    }

    const meta = extractRequestMetadata(request);
    await recordAuditLog({
      actor: auth.user.email || "admin",
      actorId: auth.user.id,
      action: auditAction,
      targetType: "health_insurance_proposal",
      targetId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      details: auditDetails,
    });

    return NextResponse.json({ proposal: formatProposal(proposal) });
  } catch (err: any) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (!auth.authenticated) return auth.response;

  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));

    // Fetch existing record first
    const { data: existing, error: fetchErr } = await supabaseServer
      .from("health_insurance_proposals")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: "Proposal not found" }, { status: 404 });
    }

    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (typeof body.status === "string") updates.status = body.status;
    if (typeof body.priority === "string") updates.priority = body.priority;
    if (typeof body.notes === "string") updates.notes = body.notes;
    if (typeof body.proposer_name === "string") updates.proposer_name = body.proposer_name;
    if (typeof body.proposer_mobile === "string") updates.proposer_mobile = body.proposer_mobile;
    if (typeof body.proposer_email === "string") updates.proposer_email = body.proposer_email;
    if (typeof body.policy_type === "string") updates.policy_type = body.policy_type;

    // Append new follow-up note if provided
    if (body.newFollowupNote && typeof body.newFollowupNote === "string") {
      const existingFollowups = Array.isArray(existing.followup_notes) ? existing.followup_notes : [];
      const newEntry = {
        id: `note-${Date.now().toString(36)}`,
        timestamp: new Date().toISOString(),
        author: auth.user.email || "Admin",
        note: body.newFollowupNote.trim(),
        status: body.status || existing.status,
      };
      updates.followup_notes = [newEntry, ...existingFollowups];
    }

    const { data: updated, error: updateErr } = await supabaseServer
      .from("health_insurance_proposals")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    await recordAuditLog({
      actor: auth.user.email || "admin",
      action: "HEALTH_INSURANCE_PROPOSAL_UPDATED",
      targetType: "health_insurance_proposals",
      targetId: id,
      details: { updates },
    });

    return NextResponse.json({ success: true, proposal: updated });
  } catch (err: any) {
    console.error("Error updating proposal:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (!auth.authenticated) return auth.response;

  try {
    const { id } = await params;

    const { data: existing } = await supabaseServer
      .from("health_insurance_proposals")
      .select("proposer_name, proposer_mobile")
      .eq("id", id)
      .maybeSingle();

    const { data: deletedRows, error: deleteErr } = await supabaseServer
      .from("health_insurance_proposals")
      .delete()
      .eq("id", id)
      .select("id");

    if (deleteErr) {
      return NextResponse.json({ error: deleteErr.message }, { status: 500 });
    }

    // Also clean up any audit_logs fallback record (by target_id or id)
    const { data: deletedAuditByTarget } = await supabaseServer
      .from("audit_logs")
      .delete()
      .eq("action", "HEALTH_INSURANCE_PROPOSAL")
      .eq("target_id", id)
      .select("id");

    const { data: deletedAuditById } = await supabaseServer
      .from("audit_logs")
      .delete()
      .eq("action", "HEALTH_INSURANCE_PROPOSAL")
      .eq("id", id)
      .select("id");

    const totalDeleted =
      (deletedRows?.length || 0) +
      (deletedAuditByTarget?.length || 0) +
      (deletedAuditById?.length || 0);

    if (totalDeleted === 0) {
      return NextResponse.json({ error: "Proposal not found" }, { status: 404 });
    }

    await recordAuditLog({
      actor: auth.user.email || "admin",
      action: "HEALTH_INSURANCE_PROPOSAL_DELETED",
      targetType: "health_insurance_proposals",
      targetId: id,
      details: { proposerName: existing?.proposer_name, mobile: existing?.proposer_mobile },
    });

    return NextResponse.json({ success: true, message: "Proposal deleted successfully" });
  } catch (err: any) {
    console.error("Error deleting proposal:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
