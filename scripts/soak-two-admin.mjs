/**
 * WealthyStep — 80-Minute Two-Admin Wall-Clock Session Soak Runner
 * Usage: node --env-file=.env.local scripts/soak-two-admin.mjs
 * Requires: dev or local prod server running on SOAK_BASE_URL (default http://localhost:3000)
 *           and TEST_ADMIN_1_EMAIL/PASSWORD, TEST_ADMIN_2_EMAIL/PASSWORD in .env.local.
 */
import fs from "node:fs";

const BASE = process.env.SOAK_BASE_URL || "http://localhost:3000";
const DURATION_MIN = Number(process.env.SOAK_MINUTES || "80");
const INTERVAL_MS = Number(process.env.SOAK_INTERVAL_MS || String(5 * 60 * 1000));
const OUT_FILE = process.env.SOAK_OUT_FILE || "soak-results.json";

async function login(email, password) {
  const res = await fetch(`${BASE}/api/admin/login/`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: BASE },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json();
  if (!res.ok || !body.token) throw new Error(`Login failed (${res.status}) for ${email}`);
  return { token: body.token, refreshToken: body.session?.refresh_token };
}

async function main() {
  const start = Date.now();
  const log = { baseUrl: BASE, startedAt: new Date().toISOString(), durationMin: DURATION_MIN, checkpoints: [] };

  const adminA = await login(process.env.TEST_ADMIN_1_EMAIL, process.env.TEST_ADMIN_1_PASSWORD);
  const adminB = await login(process.env.TEST_ADMIN_2_EMAIL, process.env.TEST_ADMIN_2_PASSWORD);

  const endAt = start + DURATION_MIN * 60 * 1000;
  let refreshedAt45 = false;

  while (Date.now() < endAt) {
    const elapsedMin = Math.round((Date.now() - start) / 60000);
    if (elapsedMin >= 45 && !refreshedAt45) {
      const oldRt = adminA.refreshToken;
      const rRes = await fetch(`${BASE}/api/admin/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: BASE },
        body: JSON.stringify({ refresh_token: oldRt }),
      });
      const rBody = await rRes.json();
      if (!rRes.ok || !rBody.token) throw new Error(`Refresh failed at ${elapsedMin}m: ${rRes.status}`);
      adminA.token = rBody.token;
      adminA.refreshToken = rBody.session?.refresh_token;
      // Verify old rotated refresh token is rejected
      const staleRes = await fetch(`${BASE}/api/admin/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: BASE },
        body: JSON.stringify({ refresh_token: oldRt }),
      });
      log.checkpoints.push({
        at: new Date().toISOString(),
        elapsedMin,
        event: "PROACTIVE_REFRESH_AND_ROTATION_CHECK",
        refreshStatus: rRes.status,
        staleReuseStatus: staleRes.status,
      });
      refreshedAt45 = true;
    }

    const [fA, fB] = await Promise.all([
      fetch(`${BASE}/api/admin/forms/`, { headers: { Authorization: `Bearer ${adminA.token}` } }),
      fetch(`${BASE}/api/admin/forms/`, { headers: { Authorization: `Bearer ${adminB.token}` } }),
    ]);

    log.checkpoints.push({
      at: new Date().toISOString(),
      elapsedMin,
      formsStatusA: fA.status,
      formsStatusB: fB.status,
    });
    fs.writeFileSync(OUT_FILE, JSON.stringify(log, null, 2));

    if (Date.now() + INTERVAL_MS > endAt) break;
    await new Promise((r) => setTimeout(r, INTERVAL_MS));
  }

  // Explicit logout check
  const outRes = await fetch(`${BASE}/api/admin/logout/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${adminA.token}`, Origin: BASE },
  });
  const postOut = await fetch(`${BASE}/api/admin/forms/`, {
    headers: { Authorization: `Bearer ${adminA.token}` },
  });
  log.completedAt = new Date().toISOString();
  log.logoutStatus = outRes.status;
  log.postLogoutFormsStatus = postOut.status;
  fs.writeFileSync(OUT_FILE, JSON.stringify(log, null, 2));
  console.log("Soak complete:", { checkpoints: log.checkpoints.length, postLogoutFormsStatus: postOut.status });
}

main().catch((err) => {
  console.error("Soak failed:", err);
  process.exit(1);
});
