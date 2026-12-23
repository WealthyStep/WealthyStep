import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { extractRequestMetadata } from "@/lib/audit";
import { supabaseServer } from "@/lib/supabase-server";
import { invalidateStorageMetricsCache } from "@/app/api/admin/storage/metrics/route";

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.authenticated) return auth.response;

  try {
    const body = await request.json().catch(() => ({}));
    let retentionDays = 30;
    if (body.all === true) {
      retentionDays = 0;
    } else if (typeof body.days === "number") {
      if (!Number.isFinite(body.days) || !Number.isInteger(body.days) || body.days < 1 || body.days > 3650) {
        return NextResponse.json(
          { error: "Invalid retention days. Must be an integer between 1 and 3650." },
          { status: 400 }
        );
      }
      retentionDays = body.days;
    }

    if (!supabaseServer) {
      return NextResponse.json(
        { error: "Database service unavailable. Atomic purge aborted safely." },
        { status: 503 }
      );
    }

    const reqMeta = extractRequestMetadata(request);

    // Atomic DB RPC ONLY: deletes non-protected logs & inserts AUDIT_LOGS_PURGED in one transaction.
    // Never fall back to non-transactional deletion that could erase logs without recording the purge event.
    const { data: rpcData, error: rpcError } = await supabaseServer.rpc("ws_purge_audit_logs", {
      p_actor: auth.user.email || "admin",
      p_actor_id: auth.user.id || null,
      p_retention_days: retentionDays,
      p_ip: reqMeta.ipAddress || null,
      p_user_agent: reqMeta.userAgent || null,
    });

    if (rpcError || !rpcData) {
      console.error("Atomic ws_purge_audit_logs RPC failed:", rpcError);
      return NextResponse.json(
        {
          error:
            "Atomic audit purge RPC (ws_purge_audit_logs) is unavailable or failed. No audit logs were modified.",
        },
        { status: 503 }
      );
    }

    const result = {
      deletedAuditLogs: Number((rpcData as any).deletedAuditLogs ?? 0),
      deletedOtps: Number((rpcData as any).deletedOtps ?? 0),
      deletedSessions: Number((rpcData as any).deletedSessions ?? 0),
    };

    invalidateStorageMetricsCache();

    const msg = retentionDays === 0
      ? `Successfully cleared all ${result.deletedAuditLogs} audit records, ${result.deletedOtps} expired OTPs, and ${result.deletedSessions} expired sessions.`
      : `Successfully purged ${result.deletedAuditLogs} audit logs older than ${retentionDays} days, ${result.deletedOtps} expired OTPs, and ${result.deletedSessions} expired sessions.`;

    return NextResponse.json({
      success: true,
      message: msg,
      result,
    });
  } catch (err: any) {
    console.error("Error purging audit logs:", err);
    return NextResponse.json(
      { error: "Failed to purge old audit records." },
      { status: 500 }
    );
  }
}
