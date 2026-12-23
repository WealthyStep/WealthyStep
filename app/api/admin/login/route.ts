import { NextResponse } from "next/server";
import { createSupabaseAuthClient } from "@/lib/supabase-server";
import { cacheAdminSession, isAuthorizedAdmin, validateCsrfOrigin } from "@/lib/admin-auth";
import { recordAuditLog } from "@/lib/audit";

// Sliding-window IP rate limiter to protect against brute-force password guessing
interface RateLimitEntry {
  attempts: number;
  resetAt: number;
}
const loginAttemptsMap = new Map<string, RateLimitEntry>();
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_ATTEMPTS = 5;

function getClientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

function checkRateLimit(key: string): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const entry = loginAttemptsMap.get(key);

  if (!entry || now > entry.resetAt) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (entry.attempts >= MAX_FAILED_ATTEMPTS) {
    const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
    return { allowed: false, retryAfterSeconds: Math.max(1, retryAfter) };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

function recordFailedAttempt(key: string) {
  const now = Date.now();
  const entry = loginAttemptsMap.get(key);

  if (!entry || now > entry.resetAt) {
    loginAttemptsMap.set(key, { attempts: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    entry.attempts += 1;
  }
}

function clearRateLimit(key: string) {
  loginAttemptsMap.delete(key);
}

export async function POST(request: Request) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.valid) {
    return NextResponse.json(
      { error: "Cross-origin request forbidden." },
      { status: 403 }
    );
  }
  const ip = getClientIp(request);
  const userAgent = request.headers.get("user-agent") || "unknown";

  try {
    const body = await request.json().catch(() => ({}));
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const rateKey = ip !== "unknown" ? ip : `email:${String(email).toLowerCase().trim()}`;

    // 1. Enforce Rate Limiting (IP or normalized email fallback)
    const rateLimit = checkRateLimit(rateKey);
    if (!rateLimit.allowed) {
      console.warn(`[Security Alert] Rate limit triggered for ${rateKey} on /api/admin/login`);
      await recordAuditLog({
        actor: String(email).toLowerCase().trim(),
        action: "ADMIN_LOGIN_RATE_LIMITED",
        module: "auth",
        targetType: "auth",
        result: "denied",
        ipAddress: ip,
        userAgent,
        details: { retryAfterSeconds: rateLimit.retryAfterSeconds },
      });
      return NextResponse.json(
        {
          error: `Too many failed login attempts. For security reasons, please wait ${Math.ceil(
            rateLimit.retryAfterSeconds / 60
          )} minutes before trying again.`,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateLimit.retryAfterSeconds),
          },
        }
      );
    }

    // Authenticate securely on the server via ephemeral auth client (never mutates singleton supabaseServer)
    const authClient = createSupabaseAuthClient();
    const authPromise = authClient.auth.signInWithPassword({
      email: String(email).trim(),
      password: String(password),
    });
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Supabase auth timeout (4500ms limit)")), 4500)
    );

    let data: any = null;
    let error: any = null;

    try {
      const res = await Promise.race([authPromise, timeoutPromise]);
      data = res.data;
      error = res.error;
    } catch (fetchErr: any) {
      error = fetchErr;
    }

    if (error || !data?.session) {
      recordFailedAttempt(rateKey);

      const isFetchError =
        error?.name === "AuthRetryableFetchError" ||
        error?.message?.toLowerCase().includes("fetch failed") ||
        error?.message?.toLowerCase().includes("timeout") ||
        (error as any)?.status === 0;

      if (!isFetchError) {
        console.warn("Invalid admin credentials entered for:", email);
      } else {
        console.warn("Supabase auth connection notice: temporarily unreachable or network latency.");
      }

      await recordAuditLog({
        actor: String(email).toLowerCase().trim(),
        action: "ADMIN_LOGIN_FAILED",
        module: "auth",
        targetType: "auth",
        result: "failure",
        ipAddress: ip,
        userAgent,
        details: { reason: isFetchError ? "auth_service_unreachable" : "invalid_credentials" },
      });

      const errorMessage = isFetchError
        ? "Network connection issue: Unable to reach authentication service. Please check your internet connection and try again."
        : (error?.message || "Invalid login credentials. Please check your email and password.");

      return NextResponse.json(
        { error: errorMessage },
        { status: isFetchError ? 503 : 401 }
      );
    }

    // Explicitly verify administrative role authorization
    if (!isAuthorizedAdmin(data.user)) {
      recordFailedAttempt(rateKey);
      console.warn(`[Security Alert] Non-admin user (${data.user.email}) attempted admin portal login.`);
      await recordAuditLog({
        actor: data.user.email || String(email).toLowerCase().trim(),
        actorId: data.user.id,
        actorRole: "non-admin",
        action: "ADMIN_LOGIN_DENIED",
        module: "auth",
        targetType: "auth",
        targetId: data.user.id,
        result: "denied",
        ipAddress: ip,
        userAgent,
        details: { reason: "not_authorized_admin" },
      });
      return NextResponse.json(
        { error: "Forbidden. This account does not possess administrator privileges." },
        { status: 403 }
      );
    }

    // Clear failed attempt counter upon successful login
    clearRateLimit(rateKey);

    // Cache verified admin session in memory for high-performance zero-latency auth
    if (data.session.access_token && data.user) {
      cacheAdminSession(
        data.session.access_token,
        data.user,
        (data.session.expires_in || 3600) * 1000
      );
    }

    await recordAuditLog({
      actor: data.user.email || String(email).toLowerCase().trim(),
      actorId: data.user.id,
      actorRole: data.user.app_metadata?.role || "admin",
      action: "ADMIN_LOGIN_SUCCESS",
      module: "auth",
      targetType: "auth",
      targetId: data.user.id,
      result: "success",
      ipAddress: ip,
      userAgent,
      details: { event: "password_login" },
    });

    // Respond with success, session token, and user metadata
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

    // Set HttpOnly cookies for session resilience & refresh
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
    console.error("Unexpected error in /api/admin/login:", err);
    return NextResponse.json(
      { error: "Internal server error during authentication." },
      { status: 500 }
    );
  }
}
