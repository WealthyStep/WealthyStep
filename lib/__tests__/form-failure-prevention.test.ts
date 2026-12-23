import { describe, it, expect, vi, beforeEach } from "vitest";
import { supabaseServer } from "@/lib/supabase-server";
import * as auditLib from "@/lib/audit";
import { POST as postHealth } from "@/app/api/insurance/health-proposal/route";
import { POST as postLife } from "@/app/api/insurance/life-proposal/route";
import { POST as postMutualFunds } from "@/app/api/mutual-funds/account-opening/route";
import { POST as postProgram } from "@/app/api/program/submit/route";
import { POST as postChatbot } from "@/app/api/chatbot/submit/route";

function mockFailingPrimaryTables(errorObj = { code: "42P01", message: "relation does not exist" }) {
  const auditInsertSpy = vi.fn().mockResolvedValue({ data: { id: "aud-err-1" }, error: null });
  vi.spyOn(supabaseServer, "from").mockImplementation((table: string) => {
    if (table === "audit_logs") {
      return {
        insert: (payload: any) => {
          auditInsertSpy(payload);
          return {
            select: () => ({
              single: () => Promise.resolve({ data: { id: "aud-err-1" }, error: null }),
            }),
          };
        },
      } as any;
    }
    const failChain: any = {
      insert: () => failChain,
      update: () => failChain,
      eq: () => failChain,
      select: () => failChain,
      single: () => Promise.resolve({ data: null, error: errorObj }),
    };
    return failChain;
  });
  return auditInsertSpy;
}

describe("Phase 4 Permanent Data Loss Prevention — Public Form Failure Handling", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("health-proposal returns 503 retryable and never stores business record in audit_logs when primary DB fails", async () => {
    mockFailingPrimaryTables({ code: "42P01", message: "missing table health_insurance_proposals" });
    const auditSpy = vi.spyOn(auditLib, "recordAuditLog").mockResolvedValue({ ok: true });

    const req = new Request("http://localhost:3000/api/insurance/health-proposal/", {
      method: "POST",
      headers: { "Content-Type": "application/json", host: "localhost:3000" },
      body: JSON.stringify({
        proposerName: "Test Proposer",
        proposerPan: "ABCDE1234F",
        proposerDob: "1990-01-01",
        proposerAadhar: "123456789012",
        proposerMobile: "9876543210",
        proposerEmail: "test@example.com",
        proposerAddress: "123 Street, Hyderabad",
        employmentStatus: "Salaried Employee (PF credit)",
        companyName: "WealthyStep Tech",
        employmentId: "WS1024",
        policyType: "New Policy",
        adultsCount: 1,
        kidsCount: 0,
        members: [
          {
            id: "member-1",
            role: "Adult 1 (Self)",
            relation: "Self",
            fullName: "Test Proposer",
            dob: "1990-01-01",
            gender: "Male",
            height: "178 cm",
            weight: "70 kg",
          },
        ],
        insuredEmail: "test@example.com",
        insuredMobile: "9876543210",
        hasPreExistingIllness: false,
        hasTobaccoAlcoholHabits: false,
        currentAddress: "123 Street, Hyderabad",
        nomineeName: "Nominee Name",
        nomineeDob: "1992-01-01",
        nomineeRelation: "Spouse",
        nomineeAddressOption: "Same as Proposer person address",
        nomineeMobile: "9876543211",
        nomineeEmail: "nominee@example.com",
        nomineeBankName: "HDFC Bank",
        nomineeBankAccountName: "Nominee Name",
        nomineeBankIfsc: "HDFC0001234",
        nomineeBankAccountNumber: "123456789012",
        nomineeBankAccountType: "Savings",
        consentContactAccepted: true,
        consentDisclosureAccepted: true,
        turnstileToken: "fallback-token",
      }),
    });

    const res = await postHealth(req);
    const body = await res.json();

    expect(res.status).toBe(503);
    expect(body.retryable).toBe(true);
    expect(body.success).not.toBe(true);
    expect(auditSpy).toHaveBeenCalledWith(
      expect.objectContaining({ action: "HEALTH_INSURANCE_PERSISTENCE_FAILED", result: "failure" })
    );
    expect(JSON.stringify(auditSpy.mock.calls)).not.toContain("audit_log_fallback");
  });

  it("life-proposal returns 503 retryable and never stores business record in audit_logs when primary DB fails", async () => {
    mockFailingPrimaryTables({ code: "42501", message: "RLS permission denied" });
    const auditSpy = vi.spyOn(auditLib, "recordAuditLog").mockResolvedValue({ ok: true });

    const req = new Request("http://localhost:3000/api/insurance/life-proposal/", {
      method: "POST",
      headers: { "Content-Type": "application/json", host: "localhost:3000" },
      body: JSON.stringify({
        fullName: "Test Life Proposer",
        proposerEmail: "life@example.com",
        proposerMobile: "9876543210",
        maritalStatus: "Single",
        dob: "1992-05-12",
        qualification: "Graduate",
        height: "5 ft 10 in",
        weight: 72,
        motherFullName: "Mother Name",
        fatherFullName: "Father Name",
        employmentType: "Salaried Employee",
        hasExistingPolicies: false,
        existingCoverage: "0",
        currentAddress: "Hyderabad, Telangana",
        companyName: "Test Corp",
        designation: "Engineer",
        companyEmail: "life@corp.com",
        industry: "IT",
        annualIncome: "12 Lakhs",
        hasPreExistingIllness: false,
        isSmoker: false,
        isDrinker: false,
        chewsTobacco: false,
        nomineeName: "Mother Name",
        isNomineeMinor: false,
        nomineeRelation: "Mother",
        nomineeDob: "1968-01-01",
        nomineeAddressOption: "Same as Insured person address",
        nomineeMobile: "9876543211",
        nomineeEmail: "mother@example.com",
        nomineeBankName: "SBI",
        nomineeBankAccountName: "Mother Name",
        nomineeBankIfsc: "SBIN0001234",
        nomineeBankAccountNumber: "20198834567",
        nomineeBankAccountType: "Savings",
        aadharNumber: "123456789012",
        panNumber: "ABCDE1234F",
        proposerBankName: "HDFC Bank",
        proposerBankAccountNumber: "5010023456789",
        proposerBankIfsc: "HDFC0001234",
        proposerBankBranch: "Madhapur",
        proposerBankAccountName: "Test Life Proposer",
        consentContactAccepted: true,
        consentDisclosureAccepted: true,
        turnstileToken: "fallback-token",
      }),
    });

    const res = await postLife(req);
    const body = await res.json();

    expect(res.status).toBe(503);
    expect(body.retryable).toBe(true);
    expect(body.success).not.toBe(true);
    expect(auditSpy).toHaveBeenCalledWith(
      expect.objectContaining({ action: "LIFE_INSURANCE_PERSISTENCE_FAILED", result: "failure" })
    );
    expect(JSON.stringify(auditSpy.mock.calls)).not.toContain("audit_log_fallback");
  });

  it("mutual-funds/account-opening returns 503 retryable and never stores business record in audit_logs when primary DB fails", async () => {
    mockFailingPrimaryTables({ code: "ETIMEDOUT", message: "DB timeout" });
    const auditSpy = vi.spyOn(auditLib, "recordAuditLog").mockResolvedValue({ ok: true });

    const req = new Request("http://localhost:3000/api/mutual-funds/account-opening/", {
      method: "POST",
      headers: { "Content-Type": "application/json", host: "localhost:3000" },
      body: JSON.stringify({
        fullName: "Test MF Investor",
        mobile: "9876543210",
        email: "mf@example.com",
        dob: "1991-03-15",
        placeOfBirth: "Hyderabad",
        occupation: "Salaried",
        presentAddress: "Madhapur, Hyderabad",
        permanentAddressSameAsPresent: true,
        permanentAddress: "Madhapur, Hyderabad",
        maritalStatus: "Single",
        bloodGroup: "O+",
        isKycDone: "Yes",
        aadharNumber: "123456789012",
        panNumber: "ABCDE1234F",
        accountHolderName: "Test MF Investor",
        bankName: "HDFC Bank",
        bankBranch: "Madhapur",
        bankAddress: "Hyderabad",
        accountNumber: "5010023456789",
        accountType: "Savings",
        bankCity: "Hyderabad",
        pinCode: "500081",
        ifscCode: "HDFC0001234",
        micrCode: "500240012",
        nomineesCount: 1,
        nominees: [
          {
            name: "Nominee One",
            aadharLast4: "9857",
            dob: "1993-01-01",
            relation: "Spouse",
            mobile: "9876543210",
            mobileBelongsTo: "Nominee Mobile number",
            email: "nominee@example.com",
            emailBelongsTo: "Nominee Email ID",
            address: "Madhapur, Hyderabad",
            percentage: 100,
          },
        ],
        declarationAccepted: true,
        turnstileToken: "fallback-token",
      }),
    });

    const res = await postMutualFunds(req);
    const body = await res.json();

    expect(res.status).toBe(503);
    expect(body.retryable).toBe(true);
    expect(body.success).not.toBe(true);
    expect(auditSpy).toHaveBeenCalledWith(
      expect.objectContaining({ action: "MUTUAL_FUNDS_PERSISTENCE_FAILED", result: "failure" })
    );
    expect(JSON.stringify(auditSpy.mock.calls)).not.toContain("audit_log_fallback");
  });

  it("program/submit returns 503 retryable and never stores PARTICIPANT_SUBMISSION in audit_logs when primary DB fails", async () => {
    const auditInsertSpy = mockFailingPrimaryTables({ code: "42P01", message: "missing program_participants" });

    const req = new Request("http://localhost:3000/api/program/submit/", {
      method: "POST",
      headers: { "Content-Type": "application/json", host: "localhost:3000" },
      body: JSON.stringify({
        name: "Test Attendee",
        email: "attendee@example.com",
        mobile: "9876543210",
        age: 32,
        occupation: "Salaried",
        interested_in: ["Retirement"],
        consent_given: true,
        session_date: "2026-12-23",
        turnstileToken: "fallback-token",
      }),
    });

    const res = await postProgram(req);
    const body = await res.json();

    expect(res.status).toBe(503);
    expect(body.retryable).toBe(true);
    expect(body.success).not.toBe(true);
    expect(auditInsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({ action: "PARTICIPANT_PERSISTENCE_FAILED", result: "failure" })
    );
    expect(JSON.stringify(auditInsertSpy.mock.calls)).not.toContain("PARTICIPANT_SUBMISSION");
  });

  it("chatbot/submit returns 503 retryable and never stores CONTACT_ENQUIRY in audit_logs when primary DB fails", async () => {
    const auditInsertSpy = mockFailingPrimaryTables({ code: "42P01", message: "missing enquiries" });

    const req = new Request("http://localhost:3000/api/chatbot/submit/", {
      method: "POST",
      headers: { "Content-Type": "application/json", host: "localhost:3000" },
      body: JSON.stringify({
        name: "Test Lead",
        email: "lead@example.com",
        phone: "9876543210",
        service: "Mutual Fund Distribution",
        message: "Looking for SIP guidance",
        turnstileToken: "fallback-token",
      }),
    });

    const res = await postChatbot(req);
    const body = await res.json();

    expect(res.status).toBe(503);
    expect(body.retryable).toBe(true);
    expect(body.success).not.toBe(true);
    expect(auditInsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({ action: "ENQUIRY_PERSISTENCE_FAILED", result: "failure" })
    );
    expect(JSON.stringify(auditInsertSpy.mock.calls)).not.toContain("CONTACT_ENQUIRY");
  });
});
