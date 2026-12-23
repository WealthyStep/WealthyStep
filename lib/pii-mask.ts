/**
 * PII masking utilities for admin listing tables.
 * Full values remain available in authorized detail modals and audited exports.
 */

export function maskPan(pan?: string | null): string {
  const clean = (pan || "").trim().toUpperCase();
  if (!clean) return "—";
  if (clean.length <= 4) return "XXXX";
  return `${clean.slice(0, 2)}XXXX${clean.slice(-4)}`;
}

export function maskAadhaar(aadhaar?: string | null): string {
  const trimmed = (aadhaar || "").trim();
  if (/^X{4}-X{4}-\d{4}$/i.test(trimmed)) return trimmed.toUpperCase();
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "—";
  if (digits.length <= 4) return "XXXX";
  return `XXXX-XXXX-${digits.slice(-4)}`;
}

export function maskBankAccount(account?: string | null): string {
  const clean = (account || "").trim();
  if (!clean) return "—";
  if (clean.length <= 4) return "XXXX";
  return `${"X".repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}
