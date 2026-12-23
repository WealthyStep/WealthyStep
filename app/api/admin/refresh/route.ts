import { NextResponse } from "next/server";
import { createSupabaseAuthClient, supabaseServer } from "@/lib/supabase-server";
import {
  cacheAdminSession,
  checkAdminSessionRevocation,
  isAuthorizedAdmin,
  validateCsrfOrigin,
} from "@/lib/admin-auth";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.valid) {
    return NextResponse.json({ error: "Cross-origin request forbidden." }, { status: 403 });
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  const userAgent = request.headers.get("user-agent") || "unknown";

  try {
    const body = await request.json().catch(() => ({}));
    let refreshToken: string | null = body?.refresh_token || null;

    const cookieHeader = request.headers.get("cookie") || "";
    if (!refreshToken) {
      const match = cookieHeader.match(/sb-refresh-token=([^;]+)/);
      if (match) refreshToken = decodeURIComponent(match[1]);
    }

    if (!refreshToken) {
      return NextResponse.json(
        { error: "Unauthorized. Missing refresh token." },
        { status: 401 }
      );
    }

    // Check if the caller's existing access token belongs to an already-revoked session
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
    let existingAccessToken: string | null = null;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      existingAccessToken = authHeader.substring(7).trim();
    } else {
      const accessMatch = cookieHeader.match(/sb-access-token=([^;]+)/);
      if (accessMatch) existingAccessToken = decodeURIComponent(accessMatch[1]);
    }

    if (existingAccessToken) {
      const preRevCheck = await checkAdminSessionRevocation(existingAccessToken);
      if (preRevCheck.unavailable) {
        return NextResponse.json(
          { error: "Session verification temporarily unavailable. Please retry." },
          { status: 503 }
        );
      }
      if (preRevCheck.revoked) {
        const revokedRes = NextResponse.json(
          { error: "Unauthorized. Session has been revoked." },
          { status: 401 }
        );
        const clearOpts = {
          path: "/",
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax" as const,
          maxAge: 0,
          expires: new Date(0),
        };
        revokedRes.cookies.set("sb-access-token", "", clearOpts);
        revokedRes.cookies.set("sb-refresh-token", "", clearOpts);
        return revokedRes;
      }
    }

    const authClient = createSupabaseAuthClient();
    const { data, error } = await authClient.auth.refreshSession({
      refresh_token: refreshToken,
    });

    if (error || !data?.session || !data?.user) {
      await recordAuditLog({
        actor: "unknown",
        action: "ADMIN_SESSION_REFRESH_FAILED",
        module: "auth",
        targetType: "auth",
        result: "failure",
        ipAddress: ip,
        userAgent,
        details: { reason: error?.message || "Invalid or expired refresh token" },
      });
      return NextResponse.json(
        { error: "Session expired. Please sign in again." },
        { status: 401 }
      );
    }

    if (!isAuthorizedAdmin(data.user)) {
      return NextResponse.json(
        { error: "Forbidden. Administrative privileges required." },
        { status: 403 }
      );
    }

    // Durable check: ensure the refreshed session's session_id has not been revoked
    const postRevCheck = await checkAdminSessionRevocation(data.session.access_token);
    if (postRevCheck.unavailable) {
      return NextResponse.json(
        { error: "Session verification temporarily unavailable. Please retry." },
        { status: 503 }
      );
    }
    if (postRevCheck.revoked) {
      try {
        await supabaseServer.auth.admin.signOut(data.session.access_token, "local");
      } catch {}
      await recordAuditLog({
        actor: data.user.email || "admin",
        actorId: data.user.id,
        action: "ADMIN_SESSION_REFRESH_REVOKED",
        module: "auth",
        targetType: "auth",
        targetId: data.user.id,
        result: "failure",
        ipAddress: ip,
        userAgent,
        details: { reason: "Attempted refresh on a revoked session" },
      });
      const revokedRes = NextResponse.json(
        { error: "Unauthorized. Session has been revoked." },
        { status: 401 }
      );
      const clearOpts = {
        path: "/",
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax" as const,
        maxAge: 0,
        expires: new Date(0),
      };
      revokedRes.cookies.set("sb-access-token", "", clearOpts);
      revokedRes.cookies.set("sb-refresh-token", "", clearOpts);
      return revokedRes;
    }

    cacheAdminSession(
      data.session.access_token,
      data.user,
      (data.session.expires_in || 3600) * 1000
    );

    const response = NextResponse.json({
      success: true,
      token: data.session.access_token,
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
        expires_in: data.session.expires_in,
        user: {
          id: data.user.id,
          email: data.user.email,
          role: data.user.app_metadata?.role || "admin",
        },
      },
      user: {
        id: data.user.id,
        email: data.user.email,
        role: data.user.app_metadata?.role || "admin",
      },
    });

    response.cookies.set("sb-access-token", data.session.access_token, {
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: data.session.expires_in || 3600,
    });

    if (data.session.refresh_token) {
      response.cookies.set("sb-refresh-token", data.session.refresh_token, {
        path: "/",
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 3600 * 24 * 7,
      });
    }

    return response;
  } catch (err: any) {
    console.error("Error in /api/admin/refresh:", err);
    return NextResponse.json({ error: "Failed to refresh admin session." }, { status: 500 });
  }
}
