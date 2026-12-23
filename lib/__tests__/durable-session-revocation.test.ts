import { describe, it, expect, vi, beforeEach } from "vitest";

function makeJwt(payload: Record<string, any>): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.sig`;
}

// Shared simulated Postgres store across "serverless instances"
const sharedRevokedStore = new Map<string, { revocation_key: string; expires_at: string }>();
let forceRevocationSelectError = false;
let forceRevocationUpsertError = false;
const mockSignOut = vi.fn().mockResolvedValue({ error: null });
const mockRefreshSession = vi.fn();

vi.mock("@/lib/supabase-server", () => {
  return {
    supabaseServer: {
      from: (table: string) => {
        if (table === "revoked_admin_sessions") {
          return {
            upsert: async (row: any) => {
              if (forceRevocationUpsertError) {
                return { error: { message: "revoked_admin_sessions write failed" } };
              }
              sharedRevokedStore.set(row.revocation_key, {
                revocation_key: row.revocation_key,
                expires_at: row.expires_at,
              });
              return { error: null };
            },
            select: () => ({
              in: (_col: string, keys: string[]) => ({
                gt: () => ({
                  limit: async () => {
                    if (forceRevocationSelectError) {
                      return { data: null, error: { message: "connection refused" } };
                    }
                    const now = Date.now();
                    for (const k of keys) {
                      const row = sharedRevokedStore.get(k);
                      if (row && Date.parse(row.expires_at) > now) {
                        return { data: [row], error: null };
                      }
                    }
                    return { data: [], error: null };
                  },
                }),
              }),
            }),
          };
        }
        return {
          insert: async () => ({ error: null }),
        };
      },
      auth: {
        getUser: async () => ({
          data: {
            user: {
              id: "admin-1",
              email: "admin@wealthystep.com",
              app_metadata: { role: "admin" },
            },
          },
          error: null,
        }),
        admin: {
          signOut: mockSignOut,
        },
      },
    },
    createSupabaseAuthClient: () => ({
      auth: {
        refreshSession: mockRefreshSession,
      },
    }),
  };
});

describe("Durable Distributed Admin Session Revocation", () => {
  beforeEach(() => {
    sharedRevokedStore.clear();
    forceRevocationSelectError = false;
    forceRevocationUpsertError = false;
    mockSignOut.mockClear();
    mockRefreshSession.mockReset();
    vi.resetModules();
  });

  it("stores only SHA-256 session digests (no raw tokens) and revokes across fresh serverless instances without affecting unrelated sessions", async () => {
    const tokenSessionA = makeJwt({
      sub: "admin-1",
      session_id: "session-a-uuid",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const tokenSessionB = makeJwt({
      sub: "admin-1",
      session_id: "session-b-uuid",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    // Instance 1 revokes Session A
    const instance1 = await import("@/lib/admin-auth");
    await instance1.revokeAdminSessionDurably(tokenSessionA, "explicit_logout");

    // Verify no raw token or raw session_id is stored in shared DB
    const storedKeys = Array.from(sharedRevokedStore.keys());
    expect(storedKeys.length).toBe(1);
    expect(storedKeys[0]).toMatch(/^sid:[a-f0-9]{64}$/);
    expect(storedKeys[0]).not.toContain(tokenSessionA);
    expect(storedKeys[0]).not.toContain("session-a-uuid");

    // Simulate Instance 2 (fresh module load / empty in-memory maps)
    vi.resetModules();
    const instance2 = await import("@/lib/admin-auth");

    // Replaying Session A on Instance 2 must be rejected with 401
    const resA = await instance2.requireAdmin(
      new Request("http://localhost:3000/api/admin/forms/", {
        headers: { Authorization: `Bearer ${tokenSessionA}` },
      })
    );
    expect(resA.authenticated).toBe(false);
    if (!resA.authenticated) {
      expect(resA.response.status).toBe(401);
    }

    // Session B for the same admin must remain valid on Instance 2
    const resB = await instance2.requireAdmin(
      new Request("http://localhost:3000/api/admin/forms/", {
        headers: { Authorization: `Bearer ${tokenSessionB}` },
      })
    );
    expect(resB.authenticated).toBe(true);
  });

  it("prevents /api/admin/refresh/ from reactivating a revoked session even if refreshSession returns a rotated token", async () => {
    const tokenSessionA = makeJwt({
      sub: "admin-1",
      session_id: "session-a-uuid",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const rotatedTokenSessionA = makeJwt({
      sub: "admin-1",
      session_id: "session-a-uuid",
      exp: Math.floor(Date.now() / 1000) + 7200,
    });

    const authMod = await import("@/lib/admin-auth");
    await authMod.revokeAdminSessionDurably(tokenSessionA, "explicit_logout");

    mockRefreshSession.mockResolvedValue({
      data: {
        session: {
          access_token: rotatedTokenSessionA,
          refresh_token: "new-rt",
          expires_in: 3600,
        },
        user: {
          id: "admin-1",
          email: "admin@wealthystep.com",
          app_metadata: { role: "admin" },
        },
      },
      error: null,
    });

    const { POST } = await import("@/app/api/admin/refresh/route");
    const res = await POST(
      new Request("http://localhost:3000/api/admin/refresh/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({ refresh_token: "old-rt-from-session-a" }),
      })
    );

    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toContain("revoked");
  });

  it("fails closed with 503 on requireAdmin when revocation store query fails", async () => {
    const token = makeJwt({
      sub: "admin-1",
      session_id: "session-db-fail",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    forceRevocationSelectError = true;

    const authMod = await import("@/lib/admin-auth");
    const res = await authMod.requireAdmin(
      new Request("http://localhost:3000/api/admin/forms/", {
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    expect(res.authenticated).toBe(false);
    if (!res.authenticated) {
      expect(res.response.status).toBe(503);
    }
  });

  it("returns 503 on /api/admin/logout/ when durable revocation DB write fails", async () => {
    const token = makeJwt({
      sub: "admin-1",
      session_id: "session-logout-fail",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    forceRevocationUpsertError = true;

    const { POST } = await import("@/app/api/admin/logout/route");
    const res = await POST(
      new Request("http://localhost:3000/api/admin/logout/", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Origin: "http://localhost:3000",
        },
      })
    );

    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.success).toBe(false);
  });
});
