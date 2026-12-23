import { describe, it, expect, vi, beforeEach } from "vitest";
import { maskPan, maskAadhaar, maskBankAccount } from "@/lib/pii-mask";
import { sanitizeAuditDetails, recordAuditLog, pruneOldAuditLogs } from "@/lib/audit";
import { supabaseServer } from "@/lib/supabase-server";

describe("P0 Audit Integrity, Retention & PII Masking Regression Suite", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("masks PAN, Aadhaar, and Bank Account numbers for listing tables", () => {
    expect(maskPan("ABCDE1234F")).toBe("ABXXXX234F");
    expect(maskPan("")).toBe("—");
    expect(maskAadhaar("123456789012")).toBe("XXXX-XXXX-9012");
    expect(maskAadhaar("1234 5678 9012")).toBe("XXXX-XXXX-9012");
    expect(maskBankAccount("987654321012")).toBe("XXXXXXXX1012");
  });

  it("redacts sensitive credentials and financial keys from audit details", () => {
    const cleaned = sanitizeAuditDetails({
      applicant: "Test User",
      password: "SuperSecretPassword!",
      aadhar_number: "123456789012",
      bank_account_number: "987654321012",
      nested: { otp: "123456", status: "In Progress" },
    });

    expect(cleaned.applicant).toBe("Test User");
    expect(cleaned.password).toBe("[REDACTED:ord!]");
    expect(cleaned.aadhar_number).toBe("[REDACTED:9012]");
    expect(cleaned.bank_account_number).toBe("[REDACTED:1012]");
    expect(cleaned.nested.otp).toBe("[REDACTED:3456]");
    expect(cleaned.nested.status).toBe("In Progress");
  });

  it("never triggers automatic audit log deletion inside recordAuditLog", async () => {
    const insertSpy = vi.fn().mockResolvedValue({ error: null });
    const deleteSpy = vi.fn();
    vi.spyOn(supabaseServer, "from").mockImplementation((table: string) => {
      if (table === "audit_logs") {
        return { insert: insertSpy, delete: deleteSpy } as any;
      }
      return { delete: deleteSpy } as any;
    });

    const res = await recordAuditLog({
      actor: "admin@wealthystep.com",
      action: "ADMIN_LOGIN_SUCCESS",
      targetType: "auth",
      result: "success",
      details: { event: "password_login" },
    });

    expect(res.ok).toBe(true);
    expect(insertSpy).toHaveBeenCalledTimes(1);
    expect(deleteSpy).not.toHaveBeenCalled();
  });

  it("protects form submission fallback records and AUDIT_LOGS_PURGED during manual purge", async () => {
    const notMock = vi.fn().mockResolvedValue({ count: 3, error: null });
    const ltMock = vi.fn().mockReturnValue({ not: notMock });
    const lteMock = vi.fn().mockReturnValue({ not: notMock });
    const eqMock = vi.fn().mockResolvedValue({ count: 1, error: null });

    vi.spyOn(supabaseServer, "from").mockImplementation((table: string) => {
      if (table === "audit_logs") {
        return {
          delete: vi.fn().mockReturnValue({ lt: ltMock, lte: lteMock }),
        } as any;
      }
      return {
        delete: vi.fn().mockReturnValue({
          lt: vi.fn().mockResolvedValue({ count: 1, error: null }),
          lte: vi.fn().mockResolvedValue({ count: 1, error: null }),
          eq: eqMock,
        }),
      } as any;
    });

    const res30 = await pruneOldAuditLogs(30);
    expect(res30.deletedAuditLogs).toBe(3);
    expect(notMock).toHaveBeenCalledWith(
      "action",
      "in",
      expect.stringContaining("AUDIT_LOGS_PURGED")
    );
    expect(notMock).toHaveBeenCalledWith(
      "action",
      "in",
      expect.stringContaining("LIFE_INSURANCE_PROPOSAL_SUBMITTED")
    );
  });
});
