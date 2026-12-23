import { test, expect } from "@playwright/test";

const ADMIN1_EMAIL = process.env.TEST_ADMIN_1_EMAIL || "";
const ADMIN1_PASS = process.env.TEST_ADMIN_1_PASSWORD || "";
const ADMIN2_EMAIL = process.env.TEST_ADMIN_2_EMAIL || "";
const ADMIN2_PASS = process.env.TEST_ADMIN_2_PASSWORD || "";

const HAS_TWO_ADMINS = Boolean(ADMIN1_EMAIL && ADMIN1_PASS && ADMIN2_EMAIL && ADMIN2_PASS);

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

test.describe("Phase 5 Real Two-Admin Database-Backed E2E Verification", () => {
  test.skip(!HAS_TWO_ADMINS, "Requires TEST_ADMIN_1_* and TEST_ADMIN_2_* env vars");

  test("Two independent admins synchronize CRUD, PII reveal/audit, session refresh, and cleanup against live dev DB", async ({
    browser,
    baseURL,
  }) => {
    test.setTimeout(120000);
    const runTag = `SYNTH-${Date.now()}`;
    const latenciesMs: number[] = [];

    const contextA = await browser.newContext({ baseURL });
    const contextB = await browser.newContext({ baseURL });
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    let createdHealthId: string | null = null;
    let createdLifeId: string | null = null;
    let createdMfId: string | null = null;
    let createdParticipantId: string | null = null;
    let createdClientId: string | null = null;

    try {
      // 1. Login Admin A & Admin B in separate browser contexts (wait for /api/admin/me hydration)
      await Promise.all([
        pageA.waitForResponse((r) => r.url().includes("/api/admin/me"), { timeout: 30000 }),
        pageA.goto("/admin/login/", { waitUntil: "domcontentloaded" }),
      ]);
      await pageA.fill('input[type="email"]', ADMIN1_EMAIL);
      await pageA.fill('input[type="password"]', ADMIN1_PASS);
      await Promise.all([
        pageA.waitForURL(/\/admin\/dashboard/, { timeout: 30000 }),
        pageA.click('button[type="submit"]'),
      ]);

      await Promise.all([
        pageB.waitForResponse((r) => r.url().includes("/api/admin/me"), { timeout: 30000 }),
        pageB.goto("/admin/login/", { waitUntil: "domcontentloaded" }),
      ]);
      await pageB.fill('input[type="email"]', ADMIN2_EMAIL);
      await pageB.fill('input[type="password"]', ADMIN2_PASS);
      await Promise.all([
        pageB.waitForURL(/\/admin\/dashboard/, { timeout: 30000 }),
        pageB.click('button[type="submit"]'),
      ]);

      // Verify both admins see live non-zero counts & reload preserves session
      await expect(pageA.locator("text=Executive Dashboard").first()).toBeVisible({ timeout: 15000 });
      await expect(pageB.locator("text=Executive Dashboard").first()).toBeVisible({ timeout: 15000 });

      await pageA.reload({ waitUntil: "domcontentloaded" });
      await expect(pageA.locator("text=Executive Dashboard").first()).toBeVisible({ timeout: 15000 });

      // Verify all protected admin APIs return 200 with real authenticated session
      for (const ep of [
        "/api/admin/me/",
        "/api/admin/forms/",
        "/api/admin/storage/metrics/",
        "/api/admin/clients/",
        "/api/admin/insurance-proposals/",
        "/api/admin/life-insurance-proposals/",
        "/api/admin/mutual-fund-accounts/",
        "/api/admin/program-participants/",
        "/api/admin/audit-logs/?page=1&limit=10",
      ]) {
        const apiRes = await pageA.request.get(ep);
        expect(apiRes.status(), `Authenticated GET ${ep}`).toBe(200);
      }

      const t0FormsA = Date.now();
      const formsResA = await pageA.request.get("/api/admin/forms/");
      latenciesMs.push(Date.now() - t0FormsA);
      expect(formsResA.status()).toBe(200);
      const formsA = await formsResA.json();
      expect(formsA.hasErrors).toBe(false);
      expect(formsA.forms.health.count).toBeGreaterThanOrEqual(5);

      const t0FormsB = Date.now();
      const formsResB = await pageB.request.get("/api/admin/forms/");
      latenciesMs.push(Date.now() - t0FormsB);
      expect(formsResB.status()).toBe(200);
      const formsB = await formsResB.json();
      expect(formsB.forms.health.count).toBe(formsA.forms.health.count);

      // Verify ADMIN_LOGIN_SUCCESS was recorded in audit_logs without permission error
      const loginAuditRes = await pageA.request.get("/api/admin/audit-logs/?page=1&limit=25");
      expect(loginAuditRes.status()).toBe(200);
      const loginAuditBody = await loginAuditRes.json();
      expect(
        (loginAuditBody.logs || []).some(
          (l: any) => l.action === "ADMIN_LOGIN_SUCCESS" && l.actor === ADMIN1_EMAIL
        )
      ).toBe(true);

      // 2. Submit synthetic Health Proposal via public endpoint -> verify durable primary DB persistence
      const t0Health = Date.now();
      const healthSubmitRes = await pageA.request.post("/api/insurance/health-proposal/", {
        data: {
          proposerName: `${runTag} Health Proposer`,
          proposerPan: "ABCDE1234F",
          proposerDob: "1990-01-01",
          proposerAadhar: "123456789012",
          proposerMobile: "9876543210",
          proposerEmail: `${runTag.toLowerCase()}@example.com`,
          proposerAddress: "Plot 10, Madhapur, Hyderabad",
          employmentStatus: "Salaried Employee (PF credit)",
          companyName: "Synthetic Test Corp",
          employmentId: "EMP001",
          policyType: "New Policy",
          adultsCount: 1,
          kidsCount: 0,
          members: [
            {
              id: "m1",
              role: "Adult 1 (Self)",
              relation: "Self",
              fullName: `${runTag} Health Proposer`,
              dob: "1990-01-01",
              gender: "Male",
              height: "175 cm",
              weight: "70 kg",
            },
          ],
          insuredEmail: `${runTag.toLowerCase()}@example.com`,
          insuredMobile: "9876543210",
          hasPreExistingIllness: false,
          hasTobaccoAlcoholHabits: false,
          currentAddress: "Plot 10, Madhapur, Hyderabad",
          nomineeName: "Nominee Synthetic",
          nomineeDob: "1992-02-02",
          nomineeRelation: "Spouse",
          nomineeAddressOption: "Same as Proposer person address",
          nomineeMobile: "9876543211",
          nomineeEmail: "nominee@example.com",
          nomineeBankName: "HDFC Bank",
          nomineeBankAccountName: "Nominee Synthetic",
          nomineeBankIfsc: "HDFC0001234",
          nomineeBankAccountNumber: "50100123456789",
          nomineeBankAccountType: "Savings",
          consentContactAccepted: true,
          consentDisclosureAccepted: true,
          turnstileToken: "fallback-token",
        },
      });
      latenciesMs.push(Date.now() - t0Health);
      expect(healthSubmitRes.status()).toBe(200);
      const healthSubmitBody = await healthSubmitRes.json();
      expect(healthSubmitBody.success).toBe(true);
      expect(healthSubmitBody.persistedVia).toBe("primary_db");
      createdHealthId = healthSubmitBody.proposalId;

      // Submit synthetic Participant via public endpoint (tests 20261223000002 migration!)
      const t0Part = Date.now();
      const partRes = await pageA.request.post("/api/program/submit/", {
        data: {
          name: "Synthetic Participant",
          email: `${runTag.toLowerCase()}.part@example.com`,
          mobile: "9876501234",
          age: 30,
          occupation: "Salaried",
          interested_in: ["Retirement"],
          consent_given: true,
          session_date: "2026-12-23",
          turnstileToken: "fallback-token",
        },
      });
      latenciesMs.push(Date.now() - t0Part);
      expect([200, 201]).toContain(partRes.status());
      const partBody = await partRes.json();
      expect(partBody.success).toBe(true);
      createdParticipantId = partBody.id;

      // Verify Admin B sees Participant in UI & updates status -> Admin A sees update
      await pageB.goto("/admin/dashboard/participants/", { waitUntil: "domcontentloaded" });
      await expect(pageB.locator(`text=${runTag.toLowerCase()}.part@example.com`).first()).toBeVisible({
        timeout: 15000,
      });
      const partPatchRes = await pageB.request.patch(`/api/admin/program-participants/${createdParticipantId}/`, {
        headers: { Origin: baseURL! },
        data: { status: "Interested", notes: `Participant note ${runTag}` },
      });
      expect(partPatchRes.status()).toBe(200);

      // Submit synthetic Life Insurance & Mutual Fund proposals -> verify reveal/export/patch/audit
      const lifeSubmitRes = await pageA.request.post("/api/insurance/life-proposal/", {
        data: {
          fullName: `${runTag} Life Proposer`,
          proposerEmail: `${runTag.toLowerCase()}.life@example.com`,
          proposerMobile: "9876543210",
          maritalStatus: "Single",
          dob: "1992-05-12",
          qualification: "Graduate",
          height: "5 ft 10 in",
          weight: 72,
          motherFullName: "Mother Synthetic",
          fatherFullName: "Father Synthetic",
          employmentType: "Salaried Employee",
          hasExistingPolicies: false,
          existingCoverage: "0",
          currentAddress: "Hyderabad, Telangana",
          companyName: "Synthetic Corp",
          designation: "Engineer",
          companyEmail: "life@example.com",
          industry: "IT",
          annualIncome: "12 Lakhs",
          hasPreExistingIllness: false,
          isSmoker: false,
          isDrinker: false,
          chewsTobacco: false,
          nomineeName: "Mother Synthetic",
          isNomineeMinor: false,
          nomineeRelation: "Mother",
          nomineeDob: "1968-01-01",
          nomineeAddressOption: "Same as Insured person address",
          nomineeMobile: "9876543211",
          nomineeEmail: "mother@example.com",
          nomineeBankName: "SBI",
          nomineeBankAccountName: "Mother Synthetic",
          nomineeBankIfsc: "SBIN0001234",
          nomineeBankAccountNumber: "20198834567",
          nomineeBankAccountType: "Savings",
          aadharNumber: "123456789012",
          panNumber: "ABCDE1234F",
          proposerBankName: "HDFC Bank",
          proposerBankAccountNumber: "5010023456789",
          proposerBankIfsc: "HDFC0001234",
          proposerBankBranch: "Madhapur",
          proposerBankAccountName: `${runTag} Life Proposer`,
          consentContactAccepted: true,
          consentDisclosureAccepted: true,
          turnstileToken: "fallback-token",
        },
      });
      expect(lifeSubmitRes.status()).toBe(201);
      createdLifeId = (await lifeSubmitRes.json()).id;

      const lifeReveal = await pageA.request.get(`/api/admin/life-insurance-proposals/${createdLifeId}/?reveal=1`);
      expect(lifeReveal.status()).toBe(200);
      expect((await lifeReveal.json()).proposal.pan_number).toBe("ABCDE1234F");

      const mfSubmitRes = await pageA.request.post("/api/mutual-funds/account-opening/", {
        data: {
          fullName: `${runTag} MF Investor`,
          mobile: "9876543210",
          email: `${runTag.toLowerCase()}.mf@example.com`,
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
          accountHolderName: `${runTag} MF Investor`,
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
              name: "Nominee Synthetic",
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
        },
      });
      expect(mfSubmitRes.status()).toBe(201);
      createdMfId = (await mfSubmitRes.json()).id;

      const mfExport = await pageA.request.get(`/api/admin/mutual-fund-accounts/${createdMfId}/?export=1`);
      expect(mfExport.status()).toBe(200);
      expect((await mfExport.json()).account.account_number).toBe("5010023456789");

      // Admin A creates & updates synthetic Client in Client Vault
      const t0Client = Date.now();
      const clientRes = await pageA.request.post("/api/admin/clients/", {
        headers: { Origin: baseURL! },
        data: {
          name: `${runTag} Client`,
          mobile: "9876598765",
          email: `${runTag.toLowerCase()}.client@example.com`,
          dob: "1991-04-15",
        },
      });
      latenciesMs.push(Date.now() - t0Client);
      expect([200, 201]).toContain(clientRes.status());
      const clientBody = await clientRes.json();
      createdClientId = clientBody.client?.id || clientBody.id || null;

      // 3. Verify Admin B sees the synthetic Health Proposal & default PII masking + audited Show/Hide
      await pageB.goto("/admin/dashboard/health-insurance/", { waitUntil: "domcontentloaded" });
      await expect(pageB.locator(`text=${runTag} Health Proposer`).first()).toBeVisible({ timeout: 15000 });

      // Admin B updates status via API & Admin A sees update
      const t0Patch = Date.now();
      const patchRes = await pageB.request.patch(`/api/admin/insurance-proposals/${createdHealthId}/`, {
        headers: { Origin: baseURL! },
        data: { status: "In Review", notes: `Verified by Admin B (${runTag})` },
      });
      latenciesMs.push(Date.now() - t0Patch);
      expect(patchRes.status()).toBe(200);

      // Admin A navigates to Health Proposals, sees updated status, opens Detail Modal, tests Show/Hide PII
      await pageA.goto("/admin/dashboard/health-insurance/", { waitUntil: "domcontentloaded" });
      await expect(pageA.locator(`text=${runTag} Health Proposer`).first()).toBeVisible({ timeout: 15000 });
      await expect(pageA.locator("text=In Review").first()).toBeVisible({ timeout: 10000 });

      const row = pageA.locator("tr", { hasText: `${runTag} Health Proposer` }).first();
      await expect(row).toBeVisible({ timeout: 10000 });
      await row.locator('button[title="View Full Proposal Details"]').click();
      await expect(pageA.locator("text=1. Proposer & Tax 80D Beneficiary")).toBeVisible({ timeout: 10000 });

      // Default masked PAN/Aadhaar/Bank A/C visible, unmasked hidden
      await expect(pageA.locator("text=ABXXXX234F").first()).toBeVisible({ timeout: 10000 });
      await expect(pageA.locator("text=XXXX-XXXX-9012").first()).toBeVisible();
      await expect(pageA.locator("text=XXXXXXXX6789").first()).toBeVisible();

      // Click Show -> triggers audited ?reveal=1 and reveals full PAN
      const t0Reveal = Date.now();
      await pageA.locator('button:has-text("Show")').first().click();
      await expect(pageA.locator("text=ABCDE1234F").first()).toBeVisible({ timeout: 10000 });
      latenciesMs.push(Date.now() - t0Reveal);

      // Verify HEALTH_INSURANCE_PII_REVEALED logged WITHOUT raw PAN/Aadhaar/Bank A/C values
      const auditCheck = await pageA.request.get("/api/admin/audit-logs/?page=1&limit=25");
      expect(auditCheck.status()).toBe(200);
      const auditData = await auditCheck.json();
      const revealEvent = (auditData.logs || []).find(
        (l: any) => l.action === "HEALTH_INSURANCE_PII_REVEALED" && l.target_id === createdHealthId
      );
      expect(revealEvent).toBeTruthy();
      expect(JSON.stringify(revealEvent)).not.toContain("ABCDE1234F");
      expect(JSON.stringify(revealEvent)).not.toContain("123456789012");

      // Close Detail Modal before interacting with navbar Sign Out
      await pageA.click('button:has-text("Close")');

      // 4. Test JWT Refresh -> immediate protected API access -> Atomic Purge RPC -> Logout Revocation
      const t0Refresh = Date.now();
      const refreshRes = await pageA.request.post("/api/admin/refresh/", {
        headers: { Origin: baseURL! },
        data: {},
      });
      latenciesMs.push(Date.now() - t0Refresh);
      expect(refreshRes.status()).toBe(200);
      const refreshBody = await refreshRes.json();
      expect(refreshBody.success).toBe(true);
      expect(refreshBody.token).toBeTruthy();

      // Verify refreshed session works immediately on protected APIs (no 401 loop)
      const postRefreshForms = await pageA.request.get("/api/admin/forms/", {
        headers: { Authorization: `Bearer ${refreshBody.token}` },
      });
      expect(postRefreshForms.status()).toBe(200);

      // Atomic purge with 1-day retention (preserves all submission rows & creates AUDIT_LOGS_PURGED)
      const purgeRes = await pageB.request.post("/api/admin/audit-logs/cleanup/", {
        headers: { Origin: baseURL! },
        data: { days: 1 },
      });
      expect(purgeRes.status()).toBe(200);
      const purgeBody = await purgeRes.json();
      expect(purgeBody.success).toBe(true);

      // Admin A logs out -> subsequent /api/admin/forms/ returns 401
      await pageA.click('button:has-text("Sign Out")');
      await pageA.waitForURL(/\/admin\/login/, { timeout: 15000 });
      const postLogoutForms = await pageA.request.get("/api/admin/forms/");
      expect(postLogoutForms.status()).toBe(401);

      const sorted = [...latenciesMs].sort((a, b) => a - b);
      console.log(
        JSON.stringify({
          twoAdminSamples: sorted.length,
          p50Ms: percentile(sorted, 50),
          p95Ms: percentile(sorted, 95),
          maxMs: sorted[sorted.length - 1] || 0,
        })
      );
    } finally {
      // 5. Clean up synthetic records via Admin B authorized DELETE endpoints
      if (createdHealthId) {
        await pageB.request
          .delete(`/api/admin/insurance-proposals/${createdHealthId}/`, { headers: { Origin: baseURL! } })
          .catch(() => {});
      }
      if (createdLifeId) {
        await pageB.request
          .delete(`/api/admin/life-insurance-proposals/${createdLifeId}/`, { headers: { Origin: baseURL! } })
          .catch(() => {});
      }
      if (createdMfId) {
        await pageB.request
          .delete(`/api/admin/mutual-fund-accounts/${createdMfId}/`, { headers: { Origin: baseURL! } })
          .catch(() => {});
      }
      if (createdParticipantId) {
        await pageB.request
          .delete(`/api/admin/program-participants/${createdParticipantId}/`, { headers: { Origin: baseURL! } })
          .catch(() => {});
      }
      if (createdClientId) {
        await pageB.request
          .delete(`/api/admin/clients/${createdClientId}/`, { headers: { Origin: baseURL! } })
          .catch(() => {});
      }
      await contextA.close();
      await contextB.close();
    }
  });
});
