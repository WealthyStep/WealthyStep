import { NextResponse } from "next/server";
import { revokeAdminSessionDurably, requireAdmin, validateCsrfOrigin } from "@/lib/admin-auth";
import { supabaseServer } from "@/lib/supabase-server";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.valid) {
    return NextResponse.json(
      { error: "Cross-origin request forbidden." },
      { status: 403 }
    );
  }
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  const userAgent = request.headers.get("user-agent") || "unknown";

  try {
    let actorEmail = "admin";
    let actorId: string | null = null;
    try {
      const auth = await requireAdmin(request);
      if (auth.authenticated) {
        actorEmail = auth.user.email || "admin";
        actorId = auth.user.id;
      }
    } catch {}

    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
    let token: string | null = null;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7).trim();
    }

    if (!token) {
      const cookieHeader = request.headers.get("cookie");
      if (cookieHeader) {
        const cookies = Object.fromEntries(
          cookieHeader.split(";").map((c) => {
            const [key, ...v] = c.trim().split("=");
            return [key, decodeURIComponent(v.join("="))];
          })
        );
        token = cookies["sb-access-token"] || null;
      }
    }

    let durableRevocationOk = true;
    if (token) {
      const revResult = await revokeAdminSessionDurably(token, "explicit_logout");
      durableRevocationOk = revResult.ok;
      try {
        await supabaseServer.auth.admin.signOut(token, "local");
      } catch {}
    }

    await recordAuditLog({
      actor: actorEmail,
      actorId,
      action: "ADMIN_LOGOUT",
      module: "auth",
      targetType: "auth",
      targetId: actorId,
      result: durableRevocationOk ? "success" : "failure",
      ipAddress: ip,
      userAgent,
      details: { event: "explicit_logout", durableRevocationOk },
    });

    const clearOpts = {
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      maxAge: 0,
      expires: new Date(0),
    };

    if (!durableRevocationOk) {
      const failResponse = NextResponse.json(
        {
          success: false,
          error: "Failed to persist durable session revocation. Please retry logout.",
        },
        { status: 503 }
      );
      failResponse.cookies.set("sb-access-token", "", clearOpts);
      failResponse.cookies.set("sb-refresh-token", "", clearOpts);
      return failResponse;
    }

    const response = NextResponse.json({
      success: true,
      message: "Admin session terminated successfully.",
    });

    response.cookies.set("sb-access-token", "", clearOpts);
    response.cookies.set("sb-refresh-token", "", clearOpts);

    return response;
  } catch (err: any) {
    console.error("Logout error in /api/admin/logout:", err);
    return NextResponse.json(
      { error: "Internal server error during logout." },
      { status: 500 }
    );
  }
}
