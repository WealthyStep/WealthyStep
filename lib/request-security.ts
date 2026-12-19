/**
 * Shared server-side request security helpers:
 * - Trusted client IP extraction (never trusting spoofable localhost X-Forwarded-For in production)
 * - HTML escaping for notification emails
 * - Postgres ILIKE wildcard escaping
 */

export function getTrustedClientIp(request: Request): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const forwardedIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();

  return vercelIp || cfIp || realIp || forwardedIp || "unknown";
}

export function isTrustedLocalRequest(request: Request): boolean {
  if (process.env.NODE_ENV === "production") {
    return false;
  }

  const host = (request.headers.get("host") || "").toLowerCase();
  return (
    host.startsWith("localhost") ||
    host.startsWith("127.0.0.1") ||
    host.startsWith("[::1]")
  );
}

export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function escapeIlikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}
