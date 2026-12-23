import { supabaseServer } from "@/lib/supabase-server";

// Server-only check
if (typeof window !== "undefined") {
  throw new Error("audit.ts cannot be used on the client side");
}

export interface AuditLogEntry {
  actor: string; // e.g. admin email or 'client:uuid' or 'system'
  actorId?: string | null;
  actorRole?: string | null;
  action: string; // e.g. 'ADMIN_LOGIN_SUCCESS', 'CLIENT_CREATED', 'DOCUMENT_DOWNLOADED'
  module?: string | null;
  targetType:
    | "client"
    | "document"
    | "otp"
    | "session"
    | "auth"
    | "system"
    | "program_participants"
    | "health_insurance_proposals"
    | "health_insurance_proposal"
    | "bse_star_mf_accounts"
    | "bse_star_mf_account"
    | "mutual_fund_account"
    | "mutual_fund_accounts"
    | "mutual_funds_account"
    | "life_insurance_proposals"
    | "life_insurance_proposal";
  targetId?: string | null;
  result?: "success" | "failure" | "denied";
  correlationId?: string | null;
  userAgent?: string | null;
  details?: Record<string, any>;
  ipAddress?: string | null;
}

// Actions that must NEVER be deleted by any retention or manual purge operation:
// 1. Form submission fallback records
// 2. Audit purge history events (immutable purge control trail)
const PROTECTED_AUDIT_ACTIONS =
  "(LIFE_INSURANCE_PROPOSAL_SUBMITTED,HEALTH_INSURANCE_PROPOSAL,HEALTH_INSURANCE_PROPOSAL_RECEIVED,BSE_STAR_MF_APPLICATION_SUBMITTED,MUTUAL_FUNDS_ACCOUNT_SUBMITTED,PARTICIPANT_SUBMISSION,AUDIT_LOGS_PURGED)";

const SENSITIVE_KEY_PATTERN =
  /password|secret|token|otp|aadhar|aadhaar|pan|pan_number|panNumber|bank_account|bankAccount|account_number|accountNumber|ifsc|refresh_token|access_token/i;

export function extractRequestMetadata(request: Request): {
  ipAddress: string;
  userAgent: string;
} {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const ipAddress = (forwarded ? forwarded.split(",")[0]?.trim() : realIp?.trim()) || "unknown";
  const userAgent = request.headers.get("user-agent") || "unknown";
  return { ipAddress, userAgent };
}

export function sanitizeAuditDetails(details?: Record<string, any>): Record<string, any> {
  if (!details || typeof details !== "object") return {};
  const sanitizeValue = (val: any): any => {
    if (Array.isArray(val)) {
      return val.map((item) =>
        item && typeof item === "object" ? sanitizeAuditDetails(item) : item
      );
    }
    if (val && typeof val === "object") {
      return sanitizeAuditDetails(val);
    }
    return val;
  };

  const sanitized: Record<string, any> = {};
  for (const [k, v] of Object.entries(details)) {
    if (SENSITIVE_KEY_PATTERN.test(k)) {
      if (typeof v === "string" && v.length > 4) {
        sanitized[k] = `[REDACTED:${v.slice(-4)}]`;
      } else {
        sanitized[k] = "[REDACTED]";
      }
    } else {
      sanitized[k] = sanitizeValue(v);
    }
  }
  return sanitized;
}

/**
 * Explicit administrative purge ONLY (never triggered automatically).
 * Preserves form submission fallback records and AUDIT_LOGS_PURGED control-trail events.
 */
export async function pruneOldAuditLogs(retentionDays: number = 30): Promise<{
  deletedAuditLogs: number;
  deletedOtps: number;
  deletedSessions: number;
}> {
  try {
    const nowIso = new Date().toISOString();
    const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000).toISOString();

    let auditCount = 0;
    let otpCount = 0;
    let sessionCount = 0;

    if (retentionDays === 0) {
      const [auditRes, otpRes, sessionRes] = await Promise.all([
        supabaseServer
          .from("audit_logs")
          .delete({ count: "exact" })
          .lte("created_at", nowIso)
          .not("action", "in", PROTECTED_AUDIT_ACTIONS),
        supabaseServer.from("otp_requests").delete({ count: "exact" }).lte("created_at", nowIso),
        supabaseServer.from("verified_sessions").delete({ count: "exact" }).lte("created_at", nowIso),
      ]);

      auditCount = auditRes.count || 0;
      otpCount = otpRes.count || 0;
      sessionCount = sessionRes.count || 0;
    } else {
      const [auditRes, expiredOtpRes, verifiedOtpRes, expiredSessionRes] = await Promise.all([
        supabaseServer
          .from("audit_logs")
          .delete({ count: "exact" })
          .lt("created_at", cutoffDate)
          .not("action", "in", PROTECTED_AUDIT_ACTIONS),
        supabaseServer.from("otp_requests").delete({ count: "exact" }).lt("expires_at", nowIso),
        supabaseServer.from("otp_requests").delete({ count: "exact" }).eq("verified", true),
        supabaseServer.from("verified_sessions").delete({ count: "exact" }).lt("expires_at", nowIso),
      ]);

      auditCount = auditRes.count || 0;
      otpCount = (expiredOtpRes.count || 0) + (verifiedOtpRes.count || 0);
      sessionCount = expiredSessionRes.count || 0;
    }

    return {
      deletedAuditLogs: auditCount,
      deletedOtps: otpCount,
      deletedSessions: sessionCount,
    };
  } catch (err) {
    console.error("Failed to purge old audit logs, OTPs, and sessions:", err);
    return { deletedAuditLogs: 0, deletedOtps: 0, deletedSessions: 0 };
  }
}

/**
 * Inserts an entry into the audit_logs table for administrative compliance and tracking.
 * Automatic 30-day audit log deletion is permanently disabled.
 */
export async function recordAuditLog(entry: AuditLogEntry): Promise<{ ok: boolean; error?: string }> {
  try {
    // Preserve full payload for *_SUBMITTED fallback rows if needed, otherwise redact sensitive fields
    const isFormSubmissionFallback =
      entry.details?.persistedVia === "audit_log_fallback" ||
      entry.action.endsWith("_SUBMITTED") ||
      entry.action === "PARTICIPANT_SUBMISSION";

    const safeDetails = isFormSubmissionFallback
      ? entry.details || {}
      : sanitizeAuditDetails(entry.details);

    const enrichedDetails = {
      ...safeDetails,
      ...(entry.actorId ? { actorId: entry.actorId } : {}),
      ...(entry.actorRole ? { actorRole: entry.actorRole } : {}),
      ...(entry.module ? { module: entry.module } : {}),
      ...(entry.result ? { result: entry.result } : {}),
      ...(entry.correlationId ? { correlationId: entry.correlationId } : {}),
      ...(entry.userAgent ? { userAgent: entry.userAgent.slice(0, 200) } : {}),
    };

    const { error } = await supabaseServer.from("audit_logs").insert({
      actor: entry.actor,
      action: entry.action,
      target_type: entry.targetType,
      target_id: entry.targetId || null,
      details: enrichedDetails,
      ip_address: entry.ipAddress || null,
    });

    if (error) {
      console.error("Failed to write audit log:", error.message);
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err: any) {
    console.error("Failed to write audit log:", err);
    return { ok: false, error: err?.message || "Audit write failed" };
  }
}
