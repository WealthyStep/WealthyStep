"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { refreshAdminSession, adminFetch } from "@/lib/admin-fetch";
import { CheckCircle2, AlertCircle, RefreshCw, X } from "lucide-react";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminNavbar } from "@/components/admin/AdminNavbar";
import { DashboardOverviewTab } from "@/components/admin/DashboardOverviewTab";
import { ClientVaultTab } from "@/components/admin/ClientVaultTab";
import { AuditLogsTab } from "@/components/admin/AuditLogsTab";
import { ProgramFeedbackTab } from "@/components/admin/ProgramFeedbackTab";
import { HealthInsuranceProposalsTab } from "@/components/admin/HealthInsuranceProposalsTab";
import { LifeInsuranceProposalsTab } from "@/components/admin/LifeInsuranceProposalsTab";
import { BseStarAccountsTab } from "@/components/admin/BseStarAccountsTab";

export interface StorageMetrics {
  b2: {
    provider: string;
    bucket: string;
    region: string;
    usedBytes: number;
    totalBytes: number;
    freeBytes: number;
    usedFormatted: string;
    totalFormatted: string;
    freeFormatted: string;
    usagePercent: number;
    fileCount: number;
    tier: string;
    status: string;
  };
  supabase: {
    provider: string;
    usedBytes: number;
    totalBytes: number;
    freeBytes: number;
    usedFormatted: string;
    totalFormatted: string;
    freeFormatted: string;
    usagePercent: number;
    tier: string;
    status: string;
    tableCounts: {
      clients: number;
      documents: number;
      auditLogs: number;
      otpRequests: number;
      verifiedSessions: number;
      formSubmissions?: number;
      totalRows: number;
    };
  };
}

export interface FormModuleSummary {
  formName: string;
  count: number;
  latestSubmission: {
    id: string;
    name: string;
    status: string;
    createdAt: string;
  } | null;
}

export interface FormsSummaryMap {
  health?: FormModuleSummary;
  term?: FormModuleSummary;
  mutual_funds?: FormModuleSummary;
  program_participants?: FormModuleSummary;
}

export type AdminTab =
  | "overview"
  | "clients"
  | "proposals"
  | "life-insurance"
  | "bse-star"
  | "feedback"
  | "audit";

const TAB_ROUTES: Record<AdminTab, string> = {
  overview: "/admin/dashboard/",
  clients: "/admin/dashboard/clients/",
  proposals: "/admin/dashboard/health-insurance/",
  "life-insurance": "/admin/dashboard/life-insurance/",
  "bse-star": "/admin/dashboard/mutual-funds/",
  feedback: "/admin/dashboard/participants/",
  audit: "/admin/dashboard/audit-logs/",
};

function resolveTabFromPathname(pathname: string | null): AdminTab {
  if (!pathname) return "overview";
  const normalized = pathname.endsWith("/") ? pathname : `${pathname}/`;
  for (const [tab, route] of Object.entries(TAB_ROUTES) as Array<[AdminTab, string]>) {
    if (tab !== "overview" && normalized.startsWith(route)) {
      return tab;
    }
  }
  return "overview";
}

export function AdminDashboardView({ initialTab }: { initialTab?: AdminTab }) {
  const router = useRouter();
  const pathname = usePathname();
  const [adminUser, setAdminUser] = useState<any>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>(
    () => initialTab || resolveTabFromPathname(pathname)
  );
  const [visitedTabs, setVisitedTabs] = useState<Set<AdminTab>>(
    () => new Set([initialTab || resolveTabFromPathname(pathname)])
  );
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = localStorage.getItem("ws_admin_sidebar_open");
    if (saved === "false") {
      queueMicrotask(() => setIsDesktopSidebarOpen(false));
    }
  }, []);

  const toggleDesktopSidebar = useCallback(() => {
    setIsDesktopSidebarOpen((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("ws_admin_sidebar_open", String(next));
      }
      return next;
    });
  }, []);

  // Metric & Badge Counts
  const [clientsCount, setClientsCount] = useState(0);
  const [totalDocumentsCount, setTotalDocumentsCount] = useState(0);
  const [feedbackCount, setFeedbackCount] = useState(0);
  const [proposalsCount, setProposalsCount] = useState(0);
  const [bseStarCount, setBseStarCount] = useState(0);
  const [lifeInsuranceCount, setLifeInsuranceCount] = useState(0);
  const [formsSummary, setFormsSummary] = useState<FormsSummaryMap | null>(null);
  const [isLoadingCounts, setIsLoadingCounts] = useState(true);
  const [clientRefreshSignal, setClientRefreshSignal] = useState(0);

  // Storage Metrics State
  const [storageMetrics, setStorageMetrics] = useState<StorageMetrics | null>(null);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState<"connecting" | "live" | "error">("connecting");

  // Feedback Toast
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    const resolved = initialTab || resolveTabFromPathname(pathname);
    queueMicrotask(() => {
      setActiveTab(resolved);
      setVisitedTabs((prev) => {
        if (prev.has(resolved)) return prev;
        const next = new Set(prev);
        next.add(resolved);
        return next;
      });
    });
  }, [initialTab, pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const tabParam = new URLSearchParams(window.location.search).get("tab") as AdminTab | null;
    if (tabParam && tabParam in TAB_ROUTES) {
      queueMicrotask(() => {
        setActiveTab(tabParam);
        setVisitedTabs((prev) => {
          if (prev.has(tabParam)) return prev;
          const next = new Set(prev);
          next.add(tabParam);
          return next;
        });
      });
    }
  }, []);

  const handleTabSelect = useCallback(
    (tab: AdminTab) => {
      setActiveTab(tab);
      setVisitedTabs((prev) => {
        if (prev.has(tab)) return prev;
        const next = new Set(prev);
        next.add(tab);
        return next;
      });
      router.push(TAB_ROUTES[tab], { scroll: false });
    },
    [router]
  );

  const showFeedback = useCallback((type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  }, []);

  const sessionExpiredRef = useRef(false);

  const handleSessionExpired = useCallback(() => {
    if (sessionExpiredRef.current) return;
    sessionExpiredRef.current = true;
    if (typeof window !== "undefined") {
      localStorage.removeItem("ws_admin_session");
      sessionStorage.removeItem("ws_admin_dashboard_cache");
      document.cookie = "sb-access-token=; path=/; max-age=0";
      router.replace("/admin/login/?expired=1");
    }
  }, [router]);

  // Hydrate cached dashboard counts immediately on refresh to prevent 0-flash
  useEffect(() => {
    if (typeof window === "undefined") return;
    queueMicrotask(() => {
      try {
        const cachedRaw = sessionStorage.getItem("ws_admin_dashboard_cache");
        if (!cachedRaw) return;
        const cached = JSON.parse(cachedRaw);
        if (typeof cached.clientsCount === "number") setClientsCount(cached.clientsCount);
        if (typeof cached.totalDocumentsCount === "number") setTotalDocumentsCount(cached.totalDocumentsCount);
        if (typeof cached.proposalsCount === "number") setProposalsCount(cached.proposalsCount);
        if (typeof cached.lifeInsuranceCount === "number") setLifeInsuranceCount(cached.lifeInsuranceCount);
        if (typeof cached.bseStarCount === "number") setBseStarCount(cached.bseStarCount);
        if (typeof cached.feedbackCount === "number") setFeedbackCount(cached.feedbackCount);
        if (cached.formsSummary) setFormsSummary(cached.formsSummary);
        if (cached.storageMetrics) setStorageMetrics(cached.storageMetrics);
        setIsLoadingCounts(false);
      } catch {}
    });
  }, []);

  // Persist latest dashboard snapshot to sessionStorage
  useEffect(() => {
    if (typeof window === "undefined" || isLoadingCounts) return;
    try {
      sessionStorage.setItem(
        "ws_admin_dashboard_cache",
        JSON.stringify({
          clientsCount,
          totalDocumentsCount,
          proposalsCount,
          lifeInsuranceCount,
          bseStarCount,
          feedbackCount,
          formsSummary,
          storageMetrics,
        })
      );
    } catch {}
  }, [
    isLoadingCounts,
    clientsCount,
    totalDocumentsCount,
    proposalsCount,
    lifeInsuranceCount,
    bseStarCount,
    feedbackCount,
    formsSummary,
    storageMetrics,
  ]);

  // 1. Check Authentication Session (with single-flight refresh & wake/visibility recovery)
  useEffect(() => {
    let active = true;

    async function refreshSessionTokens(): Promise<{ token: string; user: any } | null> {
      const refreshed = await refreshAdminSession();
      return refreshed ? { token: refreshed.token, user: refreshed.user } : null;
    }

    async function checkAuth() {
      let token: string | null = null;
      let user: any = null;

      const localStr = typeof window !== "undefined" ? localStorage.getItem("ws_admin_session") : null;
      if (localStr) {
        try {
          const parsed = JSON.parse(localStr);
          const nowSec = Date.now() / 1000;
          if (parsed?.access_token && parsed.expires_at && parsed.expires_at > nowSec + 120) {
            token = parsed.access_token;
            user = parsed.user || { email: "admin@wealthystep.com" };
          } else if (parsed?.refresh_token) {
            const refreshed = await refreshSessionTokens();
            if (refreshed) {
              token = refreshed.token;
              user = refreshed.user;
            }
          }
        } catch {}
      }

      if (!token) {
        try {
          const { data: { session } } = await supabaseBrowser.auth.getSession();
          if (session?.user && session?.access_token) {
            token = session.access_token;
            user = session.user;
            if (typeof window !== "undefined") {
              localStorage.setItem("ws_admin_session", JSON.stringify(session));
            }
          }
        } catch {}
      }

      if (!token || !user) {
        try {
          const meRes = await fetch("/api/admin/me/", { credentials: "include" });
          if (meRes.ok) {
            const meData = await meRes.json();
            if (meData?.authenticated && meData?.user) {
              user = meData.user;
              token = meData.token || "cookie-authenticated";
              if (typeof window !== "undefined") {
                localStorage.setItem(
                  "ws_admin_session",
                  JSON.stringify({
                    access_token: token,
                    user,
                    expires_at: Math.floor(Date.now() / 1000) + 3600,
                  })
                );
              }
            }
          } else if (meRes.status === 401) {
            const refreshed = await refreshSessionTokens();
            if (refreshed) {
              token = refreshed.token;
              user = refreshed.user;
            }
          }
        } catch {}
      }

      if (!active) return;
      if (token && user) {
        setAdminUser(user);
        setAuthToken(token);
      } else {
        handleSessionExpired();
      }
    }

    void checkAuth();

    // Proactively refresh 1-hour Supabase JWT every 45 minutes and on tab wake/focus if near expiry
    const refreshTimer = window.setInterval(async () => {
      const refreshed = await refreshSessionTokens();
      if (refreshed && active) {
        setAdminUser(refreshed.user);
        setAuthToken(refreshed.token);
      }
    }, 45 * 60 * 1000);

    const handleVisibilityOrFocus = async () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      try {
        const localStr = localStorage.getItem("ws_admin_session");
        if (!localStr) return;
        const parsed = JSON.parse(localStr);
        const nowSec = Date.now() / 1000;
        if (parsed?.expires_at && parsed.expires_at <= nowSec + 900) {
          const refreshed = await refreshSessionTokens();
          if (refreshed && active) {
            setAdminUser(refreshed.user);
            setAuthToken(refreshed.token);
          }
        }
      } catch {}
    };

    const handleTokenRefreshed = (e: Event) => {
      const detail = (e as CustomEvent<{ token?: string; user?: any }>).detail;
      if (detail?.token && active) {
        setAuthToken(detail.token);
        if (detail.user) setAdminUser(detail.user);
      }
    };

    const handleStorageSync = (e: StorageEvent) => {
      if (e.key !== "ws_admin_session") return;
      if (!e.newValue && active) {
        handleSessionExpired();
        return;
      }
      try {
        const parsed = JSON.parse(e.newValue || "{}");
        if (parsed?.access_token && active) {
          setAuthToken(parsed.access_token);
          if (parsed.user) setAdminUser(parsed.user);
        }
      } catch {}
    };

    window.addEventListener("focus", handleVisibilityOrFocus);
    window.addEventListener("ws-admin-token-refreshed", handleTokenRefreshed);
    window.addEventListener("storage", handleStorageSync);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      active = false;
      window.clearInterval(refreshTimer);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      window.removeEventListener("ws-admin-token-refreshed", handleTokenRefreshed);
      window.removeEventListener("storage", handleStorageSync);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [handleSessionExpired]);

  const getAuthHeaders = useCallback(
    (additionalHeaders: Record<string, string> = {}) => {
      const headers: Record<string, string> = { ...additionalHeaders };
      if (authToken && authToken !== "cookie-authenticated") {
        headers["Authorization"] = `Bearer ${authToken}`;
      }
      return headers;
    },
    [authToken]
  );

  // 2. Fetch Storage Metrics
  const fetchStorageMetrics = useCallback(
    async (fresh: boolean = false) => {
      if (!authToken) return;
      setIsLoadingMetrics(true);
      try {
        const res = await adminFetch(
          `/api/admin/storage/metrics/${fresh ? "?fresh=true" : ""}`,
          {
            headers: getAuthHeaders(),
            cache: "no-store",
          },
          authToken,
          handleSessionExpired
        );

        if (res.status === 401) {
          return;
        }

        const data = await res.json();
        if (res.ok && data.b2 && data.supabase) {
          setStorageMetrics(data);
          if (typeof data.supabase.tableCounts?.clients === "number") {
            setClientsCount(data.supabase.tableCounts.clients);
          }
          if (typeof data.supabase.tableCounts?.documents === "number") {
            setTotalDocumentsCount(data.supabase.tableCounts.documents);
          }
        }
      } catch {
        // Non-blocking
      } finally {
        setIsLoadingMetrics(false);
      }
    },
    [authToken, getAuthHeaders, handleSessionExpired]
  );

  // 3. Fetch Navigation Badge Counts & Summary via /api/admin/forms
  const fetchBadgeCounts = useCallback(
    async (retryOnFail: boolean = true) => {
      if (!authToken) return;
      for (let attempt = 0; attempt <= (retryOnFail ? 1 : 0); attempt++) {
        try {
          if (attempt > 0) {
            await new Promise((r) => setTimeout(r, 600));
          }
          const res = await adminFetch(
            "/api/admin/forms/",
            {
              headers: getAuthHeaders(),
              cache: "no-store",
            },
            authToken,
            handleSessionExpired
          );

          if (res.status === 401) {
            return;
          }

          if (!res.ok) {
            if (attempt === (retryOnFail ? 1 : 0)) {
              setRealtimeStatus("error");
              setIsLoadingCounts(false);
              showFeedback("error", "Unable to sync dashboard summary. Cached counts preserved.");
            }
            continue;
          }
          const data = await res.json();
          if (data?.forms) {
            setRealtimeStatus(data.hasErrors ? "error" : "live");
            setFormsSummary(data.forms);
            if (!data.forms.health?.error && typeof data.forms.health?.count === "number") {
              setProposalsCount(data.forms.health.count);
            }
            if (!data.forms.term?.error && typeof data.forms.term?.count === "number") {
              setLifeInsuranceCount(data.forms.term.count);
            }
            if (!data.forms.mutual_funds?.error && typeof data.forms.mutual_funds?.count === "number") {
              setBseStarCount(data.forms.mutual_funds.count);
            }
            if (
              !data.forms.program_participants?.error &&
              typeof data.forms.program_participants?.count === "number"
            ) {
              setFeedbackCount(data.forms.program_participants.count);
            }
            if (data.hasErrors) {
              showFeedback("error", "Some modules failed to sync. Existing cached counts preserved.");
            }
            setIsLoadingCounts(false);
            return;
          }
        } catch {
          if (attempt === (retryOnFail ? 1 : 0)) {
            setRealtimeStatus("error");
            setIsLoadingCounts(false);
          }
        }
      }
    },
    [authToken, getAuthHeaders, handleSessionExpired, showFeedback]
  );

  useEffect(() => {
    if (authToken) {
      queueMicrotask(() => {
        void fetchBadgeCounts();
      });
    }
  }, [authToken, fetchBadgeCounts]);

  useEffect(() => {
    if (authToken && activeTab === "overview" && !storageMetrics) {
      queueMicrotask(() => {
        void fetchStorageMetrics();
      });
    }
  }, [authToken, activeTab, storageMetrics, fetchStorageMetrics]);

  // Real-time listener for badge counts & dashboard summary across all tables
  useEffect(() => {
    if (!authToken) return;

    if (authToken !== "cookie-authenticated") {
      supabaseBrowser.realtime.setAuth(authToken);
    }

    const refreshFormsAndMetrics = () => {
      fetchBadgeCounts();
      fetchStorageMetrics(true);
    };

    const channel = supabaseBrowser
      .channel("realtime-dashboard-badges")
      .on("postgres_changes", { event: "*", schema: "public", table: "health_insurance_proposals" }, refreshFormsAndMetrics)
      .on("postgres_changes", { event: "*", schema: "public", table: "life_insurance_proposals" }, refreshFormsAndMetrics)
      .on("postgres_changes", { event: "*", schema: "public", table: "bse_star_mf_accounts" }, refreshFormsAndMetrics)
      .on("postgres_changes", { event: "*", schema: "public", table: "program_participants" }, refreshFormsAndMetrics)
      .on("postgres_changes", { event: "*", schema: "public", table: "clients" }, () =>
        fetchStorageMetrics(true)
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "documents" }, () =>
        fetchStorageMetrics(true)
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "audit_logs" }, () =>
        fetchStorageMetrics(true)
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("live");
          void fetchBadgeCounts();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setRealtimeStatus(typeof navigator !== "undefined" && !navigator.onLine ? "error" : "connecting");
        }
      });

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchBadgeCounts();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      supabaseBrowser.removeChannel(channel);
    };
  }, [authToken, fetchBadgeCounts, fetchStorageMetrics]);

  const handleClientSummaryChange = useCallback((clients: number, docs: number) => {
    setClientsCount(clients);
    setTotalDocumentsCount(docs);
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/logout/", { method: "POST", credentials: "include" }).catch(() => {});
      await supabaseBrowser.auth.signOut();
    } catch {}
    if (typeof window !== "undefined") {
      localStorage.removeItem("ws_admin_session");
      sessionStorage.removeItem("ws_admin_dashboard_cache");
      document.cookie = "sb-access-token=; path=/; max-age=0";
    }
    router.push("/admin/login/");
  };

  if (!adminUser) {
    return (
      <div className="min-h-screen bg-[#110834] flex flex-col items-center justify-center text-white">
        <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4 backdrop-blur-md">
          <RefreshCw className="w-8 h-8 animate-spin text-[#84BD3C]" />
        </div>
        <p className="text-sm font-medium text-gray-300">Authenticating Vault Credentials...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7F0] flex font-sans selection:bg-[#84BD3C]/30 text-gray-800">
      <AdminSidebar
        activeTab={activeTab}
        onSelectTab={handleTabSelect}
        counts={{
          clients: clientsCount,
          proposals: proposalsCount,
          lifeInsurance: lifeInsuranceCount,
          bseStar: bseStarCount,
          feedback: feedbackCount,
        }}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        isDesktopOpen={isDesktopSidebarOpen}
        onToggleDesktop={toggleDesktopSidebar}
        realtimeStatus={realtimeStatus}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <AdminNavbar
          activeTab={activeTab}
          adminEmail={adminUser.email || "admin@wealthystep.com"}
          isSyncing={isLoadingMetrics}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          isDesktopSidebarOpen={isDesktopSidebarOpen}
          onToggleDesktopSidebar={toggleDesktopSidebar}
          onSyncMetrics={() => {
            fetchStorageMetrics(true);
            fetchBadgeCounts();
            if (activeTab === "clients") setClientRefreshSignal((n) => n + 1);
          }}
          onLogout={handleLogout}
        />

        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
          {feedback && (
            <div
              className={`p-4 rounded-2xl flex items-center justify-between text-xs sm:text-sm font-semibold shadow-md transition-all animate-fade-in ${
                feedback.type === "success"
                  ? "bg-emerald-50 text-emerald-950 border border-emerald-300"
                  : "bg-red-50 text-red-950 border border-red-300"
              }`}
            >
              <div className="flex items-center gap-2.5">
                {feedback.type === "success" ? (
                  <div className="w-7 h-7 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                ) : (
                  <div className="w-7 h-7 rounded-xl bg-red-500 text-white flex items-center justify-center shrink-0">
                    <AlertCircle className="w-4 h-4" />
                  </div>
                )}
                <span>{feedback.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="p-1 rounded-lg hover:bg-black/5 text-gray-500 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {visitedTabs.has("overview") && (
            <div className={activeTab === "overview" ? "block" : "hidden"}>
              <DashboardOverviewTab
                isActive={activeTab === "overview"}
                isLoadingCounts={isLoadingCounts}
                clientsCount={clientsCount}
                totalDocumentsCount={totalDocumentsCount}
                storageMetrics={storageMetrics}
                formsSummary={formsSummary}
                counts={{
                  proposals: proposalsCount,
                  lifeInsurance: lifeInsuranceCount,
                  bseStar: bseStarCount,
                  feedback: feedbackCount,
                }}
                onNavigate={handleTabSelect}
              />
            </div>
          )}

          {visitedTabs.has("clients") && (
            <div className={activeTab === "clients" ? "block" : "hidden"}>
              <ClientVaultTab
                authToken={authToken}
                handleSessionExpired={handleSessionExpired}
                showFeedback={showFeedback}
                onSummaryChange={handleClientSummaryChange}
                onStorageChanged={() => fetchStorageMetrics(true)}
                refreshSignal={clientRefreshSignal}
              />
            </div>
          )}

          {visitedTabs.has("proposals") && (
            <div className={activeTab === "proposals" ? "block" : "hidden"}>
              <HealthInsuranceProposalsTab
                authToken={authToken}
                handleSessionExpired={handleSessionExpired}
                showFeedback={showFeedback}
                onTotalCountChange={setProposalsCount}
              />
            </div>
          )}

          {visitedTabs.has("life-insurance") && (
            <div className={activeTab === "life-insurance" ? "block" : "hidden"}>
              <LifeInsuranceProposalsTab
                authToken={authToken}
                handleSessionExpired={handleSessionExpired}
                showFeedback={showFeedback}
                onTotalCountChange={setLifeInsuranceCount}
              />
            </div>
          )}

          {visitedTabs.has("bse-star") && (
            <div className={activeTab === "bse-star" ? "block" : "hidden"}>
              <BseStarAccountsTab
                authToken={authToken}
                handleSessionExpired={handleSessionExpired}
                showFeedback={showFeedback}
                onTotalCountChange={setBseStarCount}
              />
            </div>
          )}

          {visitedTabs.has("feedback") && (
            <div className={activeTab === "feedback" ? "block" : "hidden"}>
              <ProgramFeedbackTab
                authToken={authToken}
                handleSessionExpired={handleSessionExpired}
                showFeedback={showFeedback}
                onTotalCountChange={setFeedbackCount}
              />
            </div>
          )}

          {visitedTabs.has("audit") && (
            <div className={activeTab === "audit" ? "block" : "hidden"}>
              <AuditLogsTab
                authToken={authToken}
                handleSessionExpired={handleSessionExpired}
                showFeedback={showFeedback}
                onStorageChanged={() => fetchStorageMetrics(true)}
              />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
