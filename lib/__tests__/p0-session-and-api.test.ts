import { describe, it, expect, vi, beforeEach } from "vitest";
import { refreshAdminSession, adminFetch } from "@/lib/admin-fetch";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { supabaseServer } from "@/lib/supabase-server";
import * as adminAuth from "@/lib/admin-auth";
import * as auditLib from "@/lib/audit";
import { GET as getFormsSummary } from "@/app/api/admin/forms/route";
import { GET as getHealthList } from "@/app/api/admin/insurance-proposals/route";
import { GET as getHealthById } from "@/app/api/admin/insurance-proposals/[id]/route";
import { GET as getLifeList } from "@/app/api/admin/life-insurance-proposals/route";
import { GET as getLifeById } from "@/app/api/admin/life-insurance-proposals/[id]/route";
import { GET as getMfList } from "@/app/api/admin/mutual-fund-accounts/route";
import { GET as getMfById } from "@/app/api/admin/mutual-fund-accounts/[id]/route";
import { POST as postAuditCleanup } from "@/app/api/admin/audit-logs/cleanup/route";

describe("Phase 2 P0 Session Lifecycle, Error Integrity & PII Minimization", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("deduplicates concurrent refreshAdminSession calls into a single /api/admin/refresh/ request", async () => {
    vi.spyOn(supabaseBrowser.auth, "setSession").mockResolvedValue({ data: {}, error: null } as any);
    vi.spyOn(supabaseBrowser.realtime, "setAuth").mockImplementation(async () => {});

    let resolveFetch!: (value: Response) => void;
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        })
    );

    const p1 = refreshAdminSession();
    const p2 = refreshAdminSession();
    const p3 = refreshAdminSession();
    const p4 = refreshAdminSession();
    const p5 = refreshAdminSession();

    expect(fetchSpy).toHaveBeenCalledTimes(1);

    resolveFetch(
      new Response(
        JSON.stringify({
          success: true,
          token: "new-jwt-token",
          user: { id: "u1", email: "admin@wealthystep.com" },
          session: { access_token: "new-jwt-token", refresh_token: "new-rt" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const results = await Promise.all([p1, p2, p3, p4, p5]);
    expect(results.every((r) => r?.token === "new-jwt-token")).toBe(true);
    expect(supabaseBrowser.realtime.setAuth).toHaveBeenCalledWith("new-jwt-token");
  });

  it("retries once on 401 in adminFetch after single-flight refresh and avoids premature logout", async () => {
    vi.spyOn(supabaseBrowser.auth, "setSession").mockResolvedValue({ data: {}, error: null } as any);
    vi.spyOn(supabaseBrowser.realtime, "setAuth").mockImplementation(async () => {});

    const onExpired = vi.fn(async () => {});
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "Expired" }), { status: 401 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            token: "refreshed-jwt",
            user: { id: "u1", email: "admin@wealthystep.com" },
            session: { access_token: "refreshed-jwt", refresh_token: "rt-2" },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const res = await adminFetch(
      "/api/admin/forms/",
      { headers: { Authorization: "Bearer stale-jwt" } },
      "stale-jwt",
      onExpired
    );

    expect(res.status).toBe(200);
    expect(onExpired).not.toHaveBeenCalled();
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    const retryHeaders = new Headers(fetchSpy.mock.calls[2][1]?.headers);
    expect(retryHeaders.get("Authorization")).toBe("Bearer refreshed-jwt");
  });

  it("calls onSessionExpired when adminFetch still gets 401 after refresh", async () => {
    const onExpired = vi.fn(async () => {});
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));

    const res = await adminFetch("/api/admin/forms/", {}, "stale-jwt", onExpired);
    expect(res.status).toBe(401);
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it("flags hasErrors=true in /api/admin/forms/ when a module query fails instead of returning fake 0 counts", async () => {
    vi.spyOn(adminAuth, "requireAdmin").mockResolvedValue({
      authenticated: true,
      user: { id: "admin-1", email: "admin@wealthystep.com" } as any,
    });

    vi.spyOn(supabaseServer, "from").mockImplementation((table: string) => {
      if (table === "health_insurance_proposals" || table === "audit_logs") {
        const errChain: any = {
          select: () => errChain,
          in: () => errChain,
          order: () => errChain,
          limit: () => Promise.resolve({ data: null, count: null, error: { message: "DB timeout" } }),
          then: (resolve: any) => resolve({ data: null, count: null, error: { message: "DB timeout" } }),
        };
        return errChain;
      }
      const emptyChain: any = {
        select: () => emptyChain,
        in: () => emptyChain,
        order: () => emptyChain,
        limit: () => Promise.resolve({ data: [], count: 0, error: null }),
        then: (resolve: any) => resolve({ data: [], count: 0, error: null }),
      };
      return emptyChain;
    });

    const res = await getFormsSummary(new Request("http://localhost/api/admin/forms/"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.hasErrors).toBe(true);
    expect(body.forms.health.error).toBeTruthy();
  });

  it("masks PAN, Aadhaar, and bank account numbers in listing APIs while allowing audited ?export=1", async () => {
    vi.spyOn(adminAuth, "requireAdmin").mockResolvedValue({
      authenticated: true,
      user: { id: "admin-1", email: "admin@wealthystep.com" } as any,
    });
    const auditSpy = vi.spyOn(auditLib, "recordAuditLog").mockResolvedValue({ ok: true });

    const healthRow = {
      id: "h1",
      proposer_name: "Test Health",
      proposer_pan: "ABCDE1234F",
      proposer_aadhar: "123456789012",
      nominee_bank_account_number: "987654321012",
      status: "New",
      created_at: new Date().toISOString(),
    };
    const lifeRow = {
      id: "l1",
      full_name: "Test Life",
      pan_number: "ABCDE1234F",
      aadhar_number: "123456789012",
      proposer_bank_account_number: "987654321012",
      nominee_bank_account_number: "111122223333",
      status: "New",
      created_at: new Date().toISOString(),
    };
    const mfRow = {
      id: "m1",
      full_name: "Test MF",
      pan_number: "ABCDE1234F",
      aadhar_number: "123456789012",
      account_number: "987654321012",
      status: "New",
      created_at: new Date().toISOString(),
    };

    vi.spyOn(supabaseServer, "from").mockImplementation((table: string) => {
      const rows =
        table === "health_insurance_proposals"
          ? [healthRow]
          : table === "life_insurance_proposals"
          ? [lifeRow]
          : table === "bse_star_mf_accounts"
          ? [mfRow]
          : [];
      const chain: any = {
        select: () => chain,
        order: () => chain,
        limit: () => Promise.resolve({ data: rows, error: null }),
        eq: () => chain,
        in: () => chain,
        or: () => chain,
        then: (resolve: any) => resolve({ data: rows, error: null }),
      };
      return chain;
    });

    const hRes = await (await getHealthList(new Request("http://localhost/api/admin/insurance-proposals/"))).json();
    expect(hRes.proposals[0].proposer_pan).toBe("ABXXXX234F");
    expect(hRes.proposals[0].proposer_aadhar).toBe("XXXX-XXXX-9012");
    expect(hRes.proposals[0].nominee_bank_account_number).toBe("XXXXXXXX1012");
    expect(hRes.proposals[0].pii_masked).toBe(true);

    const lRes = await (await getLifeList(new Request("http://localhost/api/admin/life-insurance-proposals/"))).json();
    expect(lRes.proposals[0].pan_number).toBe("ABXXXX234F");
    expect(lRes.proposals[0].aadhar_number).toBe("XXXX-XXXX-9012");
    expect(lRes.proposals[0].proposer_bank_account_number).toBe("XXXXXXXX1012");
    expect(lRes.proposals[0].pii_masked).toBe(true);

    const mRes = await (await getMfList(new Request("http://localhost/api/admin/mutual-fund-accounts/"))).json();
    expect(mRes.accounts[0].pan_number).toBe("ABXXXX234F");
    expect(mRes.accounts[0].aadhar_number).toBe("XXXX-XXXX-9012");
    expect(mRes.accounts[0].account_number).toBe("XXXXXXXX1012");
    expect(mRes.accounts[0].pii_masked).toBe(true);

    // Export mode returns unmasked records and writes an audit log
    const hExport = await (
      await getHealthList(new Request("http://localhost/api/admin/insurance-proposals/?export=1"))
    ).json();
    expect(hExport.proposals[0].proposer_aadhar).toBe("123456789012");
    expect(auditSpy).toHaveBeenCalledWith(
      expect.objectContaining({ action: "HEALTH_INSURANCE_LIST_EXPORTED" })
    );
  });

  it("uses atomic ws_purge_audit_logs RPC in cleanup route and fails safely with 503 without deleting logs if RPC is unavailable", async () => {
    vi.spyOn(adminAuth, "requireAdmin").mockResolvedValue({
      authenticated: true,
      user: { id: "admin-1", email: "admin@wealthystep.com" } as any,
    });

    const rpcSpy = vi.spyOn(supabaseServer, "rpc").mockResolvedValue({
      data: { deletedAuditLogs: 4, deletedOtps: 2, deletedSessions: 1 },
      error: null,
    } as any);

    const res1 = await postAuditCleanup(
      new Request("http://localhost/api/admin/audit-logs/cleanup/", {
        method: "POST",
        body: JSON.stringify({ days: 30 }),
      })
    );
    const body1 = await res1.json();
    expect(res1.status).toBe(200);
    expect(rpcSpy).toHaveBeenCalledWith(
      "ws_purge_audit_logs",
      expect.objectContaining({ p_retention_days: 30, p_actor: "admin@wealthystep.com" })
    );
    expect(body1.result.deletedAuditLogs).toBe(4);

    // Fail-safe: when atomic RPC is unavailable, cleanup must abort with 503 and NEVER call pruneOldAuditLogs
    rpcSpy.mockResolvedValueOnce({ data: null, error: { message: "function not found" } } as any);
    const pruneSpy = vi.spyOn(auditLib, "pruneOldAuditLogs");

    const res2 = await postAuditCleanup(
      new Request("http://localhost/api/admin/audit-logs/cleanup/", {
        method: "POST",
        body: JSON.stringify({ days: 60 }),
      })
    );
    expect(res2.status).toBe(503);
    expect(pruneSpy).not.toHaveBeenCalled();
  });

  it("masks sensitive PII on [id] GET by default and reveals/audits without logging values on ?reveal=1 or ?export=1", async () => {
    vi.spyOn(adminAuth, "requireAdmin").mockResolvedValue({
      authenticated: true,
      user: { id: "admin-1", email: "admin@wealthystep.com" } as any,
    });
    const auditSpy = vi.spyOn(auditLib, "recordAuditLog").mockResolvedValue({ ok: true });

    const healthRow = {
      id: "h-rec-1",
      proposer_name: "Alice Health",
      proposer_pan: "ABCDE1234F",
      proposer_aadhar: "123456789012",
      nominee_bank_account_number: "987654321012",
      proposer_mobile: "9876543210",
      proposer_email: "alice@example.com",
      status: "New",
    };
    const lifeRow = {
      id: "l-rec-1",
      full_name: "Bob Life",
      pan_number: "ABCDE1234F",
      aadhar_number: "123456789012",
      proposer_bank_account_number: "987654321012",
      nominee_bank_account_number: "111122223333",
      status: "new",
    };
    const mfRow = {
      id: "m-rec-1",
      full_name: "Carol MF",
      pan_number: "ABCDE1234F",
      aadhar_number: "123456789012",
      account_number: "987654321012",
      status: "New",
    };

    vi.spyOn(supabaseServer, "from").mockImplementation((table: string) => {
      const row =
        table === "health_insurance_proposals"
          ? healthRow
          : table === "life_insurance_proposals"
          ? lifeRow
          : mfRow;
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        single: () => Promise.resolve({ data: row, error: null }),
        maybeSingle: () => Promise.resolve({ data: row, error: null }),
      };
      return chain;
    });

    // Default [id] view masks PAN, Aadhaar, Bank A/C while keeping operational fields visible
    const hView = await (
      await getHealthById(new Request("http://localhost/api/admin/insurance-proposals/h-rec-1/"), {
        params: Promise.resolve({ id: "h-rec-1" }),
      })
    ).json();
    expect(hView.proposal.proposer_name).toBe("Alice Health");
    expect(hView.proposal.proposer_mobile).toBe("9876543210");
    expect(hView.proposal.proposer_pan).toBe("ABXXXX234F");
    expect(hView.proposal.proposer_aadhar).toBe("XXXX-XXXX-9012");
    expect(hView.proposal.nominee_bank_account_number).toBe("XXXXXXXX1012");
    expect(hView.proposal.pii_masked).toBe(true);

    // ?reveal=1 returns unmasked PII and logs *_PII_REVEALED with NO actual sensitive values
    const lReveal = await (
      await getLifeById(new Request("http://localhost/api/admin/life-insurance-proposals/l-rec-1/?reveal=1"), {
        params: Promise.resolve({ id: "l-rec-1" }),
      })
    ).json();
    expect(lReveal.proposal.pan_number).toBe("ABCDE1234F");
    expect(lReveal.proposal.aadhar_number).toBe("123456789012");
    expect(lReveal.proposal.pii_masked).toBe(false);
    expect(auditSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: "LIFE_INSURANCE_PII_REVEALED",
        targetId: "l-rec-1",
      })
    );
    const lastAuditCall = JSON.stringify(auditSpy.mock.calls.at(-1)?.[0] || {});
    expect(lastAuditCall).not.toContain("ABCDE1234F");
    expect(lastAuditCall).not.toContain("123456789012");

    // ?export=1 returns unmasked PII and logs *_RECORD_EXPORTED
    const mExport = await (
      await getMfById(new Request("http://localhost/api/admin/mutual-fund-accounts/m-rec-1/?export=1"), {
        params: Promise.resolve({ id: "m-rec-1" }),
      })
    ).json();
    expect(mExport.account.account_number).toBe("987654321012");
    expect(auditSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: "MUTUAL_FUND_RECORD_EXPORTED",
        targetId: "m-rec-1",
      })
    );
  });
});
