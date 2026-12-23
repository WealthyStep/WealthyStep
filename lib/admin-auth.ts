import crypto from "crypto";
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import type { User } from "@supabase/supabase-js";

export type AdminAuthResult =
  | { authenticated: true; user: User }
  | { authenticated: false; response: NextResponse };

// In-memory cache for authenticated admin sessions (TTL: 15 minutes)
interface CachedUser {
  user: User;
  expiresAt: number;
}
const tokenCache = new Map<string, CachedUser>();
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const revokedTokens = new Map<string, number>();
const REVOCATION_RETENTION_DAYS = Math.max(
  7,
  Number.parseInt(process.env.ADMIN_REVOCATION_RETENTION_DAYS || "30", 10) || 30
);
const REVOKED_TTL_MS = REVOCATION_RETENTION_DAYS * 24 * 60 * 60 * 1000; // Default 30 days (covers server-side session & 7d cookie lifetime)

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function decodeJwtPayload(token: string): Record<string, any> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

export function getSessionRevocationInfo(token: string): {
  primaryKey: string;
  keys: string[];
  userId: string | null;
  expiresAtMs: number;
} {
  const tokenKey = `tok:${sha256Hex(token)}`;
  const payload = decodeJwtPayload(token);
  const sessionId =
    typeof payload?.session_id === "string" && payload.session_id.trim()
      ? payload.session_id.trim()
      : null;
  const sessionKey = sessionId ? `sid:${sha256Hex(sessionId)}` : null;
  const userId =
    typeof payload?.sub === "string" && payload.sub.trim() ? payload.sub.trim() : null;
  const jwtExpMs =
    typeof payload?.exp === "number" ? payload.exp * 1000 : Date.now() + 60 * 60 * 1000;
  const expiresAtMs = Math.max(jwtExpMs, Date.now() + REVOKED_TTL_MS);

  return {
    primaryKey: sessionKey || tokenKey,
    keys: sessionKey ? [sessionKey, tokenKey] : [tokenKey],
    userId,
    expiresAtMs,
  };
}

/**
 * Validates whether an authenticated user possesses administrative authorization.
 * Checks server-controlled claims and verified administrator email allowlist.
 */
export function isAuthorizedAdmin(user: User): boolean {
  if (!user) return false;

  // 1. Server-controlled app_metadata claims (PROTECTED: users cannot modify app_metadata)
  if (user.app_metadata?.is_admin === true || user.app_metadata?.role === "admin") {
    return true;
  }

  // NOTE: user.user_metadata is intentionally EXCLUDED here because user_metadata
  // can be updated directly by authenticated clients via supabase.auth.updateUser(),
  // which would allow privilege escalation if trusted for admin rights.

  // 2. Server-Controlled Administrator Email Allowlist (Environment & Hardcoded Default)
  const userEmail = (user.email || "").toLowerCase().trim();
  if (!userEmail) return false;

  const defaultAdmin = "admin@wealthystep.com";
  const envAdmin = (process.env.ADMIN_EMAIL || "").toLowerCase().trim();
  const envAllowlist = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const allowedEmails = new Set([
    defaultAdmin,
    "mrsivagoram@gmail.com",
    "info@wealthystep.com",
    "siva@wealthystep.com",
    envAdmin,
    ...envAllowlist,
  ].filter(Boolean));
  return allowedEmails.has(userEmail);
}

/**
 * Caches an actively verified admin session.
 * Called immediately upon successful login in /api/admin/login.
 */
export function cacheAdminSession(token: string, user: User, ttlMs: number = CACHE_TTL_MS) {
  if (!token || !user) return;
  tokenCache.set(token, {
    user,
    expiresAt: Date.now() + ttlMs,
  });
}

/**
 * Revokes and deletes a cached session token in-memory upon logout.
 * Stores only SHA-256 digests in the in-memory revocation map.
 */
export function invalidateAdminSession(token?: string | null) {
  if (!token) return;
  tokenCache.delete(token);
  const { primaryKey, keys, expiresAtMs } = getSessionRevocationInfo(token);
  for (const key of keys) {
    revokedTokens.set(key, expiresAtMs);
  }
  if (revokedTokens.size > 200) {
    const now = Date.now();
    for (const [key, exp] of revokedTokens.entries()) {
      if (exp <= now) {
        revokedTokens.delete(key);
      }
    }
  }
  return primaryKey;
}

/**
 * Persists session revocation in Supabase Postgres so all serverless instances,
 * restarts, and /api/admin/refresh/ calls immediately reject the revoked session.
 * Never stores raw access or refresh tokens.
 */
export async function revokeAdminSessionDurably(
  token?: string | null,
  reason: string = "explicit_logout"
): Promise<{ ok: boolean; error?: string }> {
  if (!token) return { ok: true };
  invalidateAdminSession(token);
  const { primaryKey, userId, expiresAtMs } = getSessionRevocationInfo(token);
  try {
    const { error } = await supabaseServer
      .from("revoked_admin_sessions")
      .upsert(
        {
          revocation_key: primaryKey,
          user_id: userId,
          reason,
          revoked_at: new Date().toISOString(),
          expires_at: new Date(expiresAtMs).toISOString(),
        },
        { onConflict: "revocation_key" }
      );
    if (error) {
      console.error("Failed to persist admin session revocation:", error.message);
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err: any) {
    const msg = err?.message || String(err);
    console.error("Unexpected error persisting admin session revocation:", msg);
    return { ok: false, error: msg };
  }
}

/**
 * Checks both in-memory and shared durable Supabase Postgres revocation state.
 * Fails closed (unavailable: true) if the shared revocation store errors.
 */
export async function checkAdminSessionRevocation(
  token: string
): Promise<{ revoked: boolean; unavailable?: boolean }> {
  if (!token) return { revoked: false };
  const { keys } = getSessionRevocationInfo(token);
  const now = Date.now();

  for (const key of keys) {
    const revokedUntil = revokedTokens.get(key);
    if (revokedUntil !== undefined) {
      if (revokedUntil > now) {
        return { revoked: true };
      }
      revokedTokens.delete(key);
    }
  }

  try {
    const fromFn = (supabaseServer as any)?.from;
    if (typeof fromFn !== "function") return { revoked: false };
    const query = fromFn.call(supabaseServer, "revoked_admin_sessions");
    if (!query || typeof query.select !== "function") return { revoked: false };

    const { data, error } = await query
      .select("revocation_key, expires_at")
      .in("revocation_key", keys)
      .gt("expires_at", new Date(now).toISOString())
      .limit(1);

    if (error) {
      console.error("Revocation store query failed (fail-closed):", error.message);
      return { revoked: false, unavailable: true };
    }

    if (Array.isArray(data) && data.length > 0) {
      const expMs = Date.parse(data[0].expires_at) || now + REVOKED_TTL_MS;
      for (const key of keys) {
        revokedTokens.set(key, expMs);
      }
      tokenCache.delete(token);
      return { revoked: true };
    }
  } catch (err: any) {
    console.error("Revocation store check threw (fail-closed):", err?.message || err);
    return { revoked: false, unavailable: true };
  }

  return { revoked: false };
}

export async function isAdminSessionRevoked(token: string): Promise<boolean> {
  const status = await checkAdminSessionRevocation(token);
  return status.revoked;
}

// Prune expired cache entries periodically
function pruneTokenCache() {
  const now = Date.now();
  if (tokenCache.size > 200) {
    for (const [key, value] of tokenCache.entries()) {
      if (value.expiresAt <= now) {
        tokenCache.delete(key);
      }
    }
  }
}

/**
 * Resolves the configured set of trusted origins based on environment settings.
 */
export function getTrustedOrigins(): Set<string> {
  const origins = new Set<string>();

  // 1. Production canonical origins
  origins.add("https://wealthystep.com");
  origins.add("https://www.wealthystep.com");

  // 2. Explicit environment overrides (e.g. Staging / Preview URLs)
  const envAppUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (envAppUrl) {
    try {
      origins.add(new URL(envAppUrl).origin);
    } catch {}
  }

  const customOrigins = (process.env.TRUSTED_ORIGINS || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  for (const o of customOrigins) {
    try {
      origins.add(new URL(o).origin);
    } catch {}
  }

  // 3. Development / Test origins (strictly prohibited in production)
  if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost:3000");
    origins.add("http://127.0.0.1:3000");
    origins.add("http://localhost");
    origins.add("http://127.0.0.1");
  }

  return origins;
}

function isOriginTrusted(originUrl: URL, trustedOrigins: Set<string>): boolean {
  if (trustedOrigins.has(originUrl.origin)) return true;
  // Allow any localhost / 127.0.0.1 port in local development (e.g. 3001 when 3000 is busy)
  if (
    process.env.NODE_ENV !== "production" &&
    originUrl.protocol === "http:" &&
    (originUrl.hostname === "localhost" || originUrl.hostname === "127.0.0.1")
  ) {
    return true;
  }
  return false;
}

/**
 * Validates whether an incoming request Origin is trusted and safe against CSRF attacks.
 * Enforces strict origin whitelist, rejecting missing, null, malformed, or untrusted origins.
 */
export function validateCsrfOrigin(request: Request): { valid: boolean; reason?: string } {
  const method = request.method.toUpperCase();
  // Safe HTTP methods do not mutate state
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    return { valid: true };
  }

  const originHeader = request.headers.get("origin");

  // Explicitly reject literal "null" Origin (sandboxed iframes, privacy modes, file: URLs)
  if (originHeader === "null") {
    return { valid: false, reason: "Literal 'null' Origin is prohibited on mutation requests." };
  }

  // If Origin header is absent:
  if (!originHeader) {
    const refererHeader = request.headers.get("referer");
    if (!refererHeader) {
      return { valid: false, reason: "Missing Origin and Referer on state-changing request." };
    }

    try {
      const refererUrl = new URL(refererHeader);
      const trusted = getTrustedOrigins();
      if (!isOriginTrusted(refererUrl, trusted)) {
        return { valid: false, reason: `Untrusted Referer origin: ${refererUrl.origin}` };
      }
      return { valid: true };
    } catch {
      return { valid: false, reason: "Malformed Referer header." };
    }
  }

  // Parse and validate Origin header
  try {
    const originUrl = new URL(originHeader);
    const trustedOrigins = getTrustedOrigins();

    if (!isOriginTrusted(originUrl, trustedOrigins)) {
      return { valid: false, reason: `Untrusted Origin: ${originUrl.origin}` };
    }

    // Protocol check: in production, HTTP origins are rejected
    if (process.env.NODE_ENV === "production" && originUrl.protocol !== "https:") {
      return { valid: false, reason: `Insecure protocol (${originUrl.protocol}) rejected in production.` };
    }

    return { valid: true };
  } catch {
    return { valid: false, reason: "Malformed Origin header." };
  }
}

/**
 * Extracts and verifies the admin session from incoming Next.js Request headers or cookies.
 * Returns the authenticated Supabase user or an appropriate 401 Unauthorized NextResponse.
 */
export async function requireAdmin(request: Request): Promise<AdminAuthResult> {
  try {
    // 0. Strict CSRF Protection on all state-changing mutations (POST, PUT, PATCH, DELETE)
    const csrfCheck = validateCsrfOrigin(request);
    if (!csrfCheck.valid) {
      console.warn(`[Security Alert: CSRF Blocked] ${csrfCheck.reason}`);
      return {
        authenticated: false,
        response: NextResponse.json(
          { error: `Forbidden. ${csrfCheck.reason}` },
          { status: 403 }
        ),
      };
    }

    let token: string | null = null;

    // 1. Check Authorization Header (Bearer <token>)
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const candidate = authHeader.substring(7).trim();
      if (candidate && candidate !== "cookie-authenticated" && candidate !== "undefined" && candidate !== "null") {
        token = candidate;
      }
    }

    // 2. Check cookies if no Bearer token in header
    if (!token) {
      const cookieHeader = request.headers.get("cookie");
      if (cookieHeader) {
        const cookies = Object.fromEntries(
          cookieHeader.split(";").map((c) => {
            const [key, ...v] = c.trim().split("=");
            return [key, decodeURIComponent(v.join("="))];
          })
        );

        // Supabase standard cookies
        token =
          cookies["sb-access-token"] ||
          cookies["supabase-auth-token"] ||
          null;

        // In case cookies are stored as JSON array by some Supabase SSR helpers
        if (!token) {
          for (const key of Object.keys(cookies)) {
            if (key.startsWith("sb-") && key.endsWith("-auth-token")) {
              try {
                const parsed = JSON.parse(cookies[key]);
                if (Array.isArray(parsed) && parsed[0]) {
                  token = parsed[0];
                  break;
                } else if (parsed?.access_token) {
                  token = parsed.access_token;
                  break;
                }
              } catch {
                token = cookies[key];
                break;
              }
            }
          }
        }
      }
    }

    if (!token) {
      return {
        authenticated: false,
        response: NextResponse.json(
          { error: "Unauthorized. Missing authentication token." },
          { status: 401 }
        ),
      };
    }

    const jwtPayload = decodeJwtPayload(token);
    if (!jwtPayload) {
      return {
        authenticated: false,
        response: NextResponse.json(
          { error: "Unauthorized. Invalid or expired session." },
          { status: 401 }
        ),
      };
    }

    const revocationStatus = await checkAdminSessionRevocation(token);
    if (revocationStatus.unavailable) {
      return {
        authenticated: false,
        response: NextResponse.json(
          { error: "Session verification temporarily unavailable. Please retry." },
          { status: 503 }
        ),
      };
    }
    if (revocationStatus.revoked) {
      tokenCache.delete(token);
      return {
        authenticated: false,
        response: NextResponse.json(
          { error: "Unauthorized. Session has been revoked." },
          { status: 401 }
        ),
      };
    }

    // Fast Path: Check memory cache to avoid 500ms network roundtrip to Supabase,
    // while strictly enforcing the JWT's actual exp claim.
    const now = Date.now();
    const cached = tokenCache.get(token);
    let jwtExpired = false;
    try {
      const parts = token.split(".");
      if (parts.length === 3) {
        const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
        if (typeof payload?.exp === "number" && payload.exp * 1000 <= now) {
          jwtExpired = true;
        }
      }
    } catch {}

    if (jwtExpired) {
      tokenCache.delete(token);
    } else if (cached && cached.expiresAt > now) {
      if (!isAuthorizedAdmin(cached.user)) {
        return {
          authenticated: false,
          response: NextResponse.json(
            { error: "Forbidden. Administrative privileges required." },
            { status: 403 }
          ),
        };
      }
      return {
        authenticated: true,
        user: cached.user,
      };
    }

    // Validate the token with Supabase Auth (with 3.5s timeout)
    let user: User | null = null;
    let authError: any = null;

    try {
      const authPromise = supabaseServer.auth.getUser(token);
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Supabase auth timeout")), 3500)
      );

      const res = await Promise.race([authPromise, timeoutPromise]);
      user = res.data?.user || null;
      authError = res.error;
    } catch (networkErr: any) {
      authError = networkErr;
    }

    if (!user) {
      tokenCache.delete(token);

      const isNetworkTimeout =
        authError?.name === "AuthRetryableFetchError" ||
        authError?.message?.toLowerCase().includes("fetch failed") ||
        authError?.message?.toLowerCase().includes("timeout") ||
        (authError as any)?.status === 0;

      return {
        authenticated: false,
        response: NextResponse.json(
          {
            error: isNetworkTimeout
              ? "Authentication service temporarily unreachable. Please retry in a moment."
              : "Unauthorized. Invalid or expired session.",
          },
          { status: isNetworkTimeout ? 503 : 401 }
        ),
      };
    }

    // Explicitly verify administrative role authorization
    if (!isAuthorizedAdmin(user)) {
      tokenCache.delete(token);
      console.warn(`[Security Alert] Non-admin user (${user.email}) attempted administrative API access.`);
      return {
        authenticated: false,
        response: NextResponse.json(
          { error: "Forbidden. Administrative privileges required." },
          { status: 403 }
        ),
      };
    }

    // Cache verified user
    pruneTokenCache();
    tokenCache.set(token, {
      user,
      expiresAt: now + CACHE_TTL_MS,
    });

    return {
      authenticated: true,
      user,
    };
  } catch (err: any) {
    console.error("Error verifying admin authentication:", err);
    return {
      authenticated: false,
      response: NextResponse.json(
        { error: "Authentication verification failed." },
        { status: 401 }
      ),
    };
  }
}

