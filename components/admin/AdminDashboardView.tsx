"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase-browser";
import {
  Users,
  FileText,
  LogOut,
  ShieldCheck,
  History,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  X,
  Database,
  Cloud,
  Sparkles,
  HeartPulse,
  TrendingUp,
} from "lucide-react";
import { ClientVaultTab } from "@/components/admin/ClientVaultTab";
import { AuditLogsTab } from "@/components/admin/AuditLogsTab";
import { ProgramFeedbackTab } from "@/components/admin/ProgramFeedbackTab";
import { HealthInsuranceProposalsTab } from "@/components/admin/HealthInsuranceProposalsTab";
import { LifeInsuranceProposalsTab } from "@/components/admin/LifeInsuranceProposalsTab";
import { BseStarAccountsTab } from "@/components/admin/BseStarAccountsTab";

interface StorageMetrics {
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
      totalRows: number;
    };
  };
}

export type AdminTab = "clients" | "proposals" | "life-insurance" | "bse-star" | "feedback" | "audit";

const TAB_ROUTES: Record<AdminTab, string> = {
  clients: "/admin/dashboard/clients/",
  proposals: "/admin/dashboard/health-insurance/",
  "life-insurance": "/admin/dashboard/life-insurance/",
  "bse-star": "/admin/dashboard/mutual-funds/",
  feedback: "/admin/dashboard/participants/",
  audit: "/admin/dashboard/audit-logs/",
};

export function AdminDashboardView({ initialTab = "clients" }: { initialTab?: AdminTab }) {
  const router = useRouter();
  const [adminUser, setAdminUser] = useState<any>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);

  // Metric & Badge Counts
  const [clientsCount, setClientsCount] = useState(0);
  const [totalDocumentsCount, setTotalDocumentsCount] = useState(0);
  const [feedbackCount, setFeedbackCount] = useState(0);
  const [proposalsCount, setProposalsCount] = useState(0);
  const [bseStarCount, setBseStarCount] = useState(0);
  const [lifeInsuranceCount, setLifeInsuranceCount] = useState(0);
  const [clientRefreshSignal, setClientRefreshSignal] = useState(0);

  // Storage Metrics State
  const [storageMetrics, setStorageMetrics] = useState<StorageMetrics | null>(null);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(false);

  // Alerts
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const tabParam = new URLSearchParams(window.location.search).get("tab") as AdminTab | null;
    if (tabParam && tabParam in TAB_ROUTES) {
      setActiveTab(tabParam);
    }
  }, []);

  const handleTabSelect = useCallback(
    (tab: AdminTab) => {
      setActiveTab(tab);
      router.push(TAB_ROUTES[tab], { scroll: false });
    },
    [router]
  );

  const showFeedback = useCallback((type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  }, []);

  const handleSessionExpired = useCallback(() => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("ws_admin_session");
      document.cookie = "sb-access-token=; path=/; max-age=0";
      window.location.href = "/admin/login/";
    }
  }, []);

  // 1. Check Authentication Session
  useEffect(() => {
    async function checkAuth() {
      let token: string | null = null;
      let user: any = null;

      const localStr = typeof window !== "undefined" ? localStorage.getItem("ws_admin_session") : null;
      if (localStr) {
        try {
          const parsed = JSON.parse(localStr);
          if (parsed?.access_token && (!parsed.expires_at || parsed.expires_at > Date.now() / 1000)) {
            token = parsed.access_token;
            user = parsed.user || { email: "admin@wealthystep.com" };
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
                    expires_at: Math.floor(Date.now() / 1000) + 3600 * 24 * 7,
                  })
                );
              }
            }
          }
        } catch {}
      }

      if (token && user) {
        setAdminUser(user);
        setAuthToken(token);
      } else {
        handleSessionExpired();
      }
    }
    checkAuth();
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
        const res = await fetch(`/api/admin/storage/metrics/${fresh ? "?fresh=true" : ""}`, {
          headers: getAuthHeaders(),
          credentials: "include",
        });

        if (res.status === 401) {
          handleSessionExpired();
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

  // 3. Fetch Navigation Badge Counts via Unified /api/admin/forms Endpoint
  const fetchBadgeCounts = useCallback(async () => {
    if (!authToken) return;
    try {
      const res = await fetch("/api/admin/forms/", {
        headers: getAuthHeaders(),
        credentials: "include",
      });

      if (res.status === 401) {
        handleSessionExpired();
        return;
      }

      if (!res.ok) return;
      const data = await res.json();
      if (data?.forms) {
        if (typeof data.forms.health?.count === "number") {
          setProposalsCount(data.forms.health.count);
        }
        if (typeof data.forms.term?.count === "number") {
          setLifeInsuranceCount(data.forms.term.count);
        }
        if (typeof data.forms.mutual_funds?.count === "number") {
          setBseStarCount(data.forms.mutual_funds.count);
        }
        if (typeof data.forms.program_participants?.count === "number") {
          setFeedbackCount(data.forms.program_participants.count);
        }
      }
    } catch {
      // silent
    }
  }, [authToken, getAuthHeaders, handleSessionExpired]);

  useEffect(() => {
    if (authToken) {
      fetchStorageMetrics();
      fetchBadgeCounts();
    }
  }, [authToken, fetchStorageMetrics, fetchBadgeCounts]);

  // Real-time listener for badge counts across all tables
  useEffect(() => {
    if (!authToken) return;

    const channel = supabaseBrowser
      .channel("realtime-dashboard-badges")
      .on("postgres_changes", { event: "*", schema: "public", table: "health_insurance_proposals" }, () =>
        fetchBadgeCounts()
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "life_insurance_proposals" }, () =>
        fetchBadgeCounts()
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "bse_star_mf_accounts" }, () =>
        fetchBadgeCounts()
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "program_participants" }, () =>
        fetchBadgeCounts()
      )
      .subscribe();

    return () => {
      supabaseBrowser.removeChannel(channel);
    };
  }, [authToken, fetchBadgeCounts]);

  const handleClientSummaryChange = useCallback((clients: number, docs: number) => {
    setClientsCount(clients);
    setTotalDocumentsCount(docs);
  }, []);

  const handleLogout = async () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("ws_admin_session");
      document.cookie = "sb-access-token=; path=/; max-age=0";
    }
    try {
      await fetch("/api/admin/logout/", { method: "POST", credentials: "include" }).catch(() => {});
      await supabaseBrowser.auth.signOut();
    } catch {}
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
    <div className="min-h-screen bg-gradient-to-b from-[#FAFBF7] via-[#F6F8F2] to-[#EEF3E6] flex flex-col font-sans selection:bg-[#84BD3C]/30 text-gray-800">
      {/* Top Action Bar */}
      <div className="border-b border-gray-200/80 bg-white/80 backdrop-blur-sm sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#F3F7EB] text-[#3C6415] flex items-center justify-center shrink-0 shadow-2xs">
              <ShieldCheck className="w-4.5 h-4.5" />
            </div>
            <div>
              <h1 className="font-extrabold text-sm sm:text-base text-[#180D45]">
                Admin <span className="text-[#446A1B]">Vault Console</span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-700">
              <div className="w-5 h-5 rounded-md bg-[#180D45] text-[#84BD3C] font-black flex items-center justify-center text-[10px]">
                A
              </div>
              <span className="hidden sm:inline font-medium max-w-[180px] truncate">{adminUser.email}</span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold transition-all cursor-pointer active:scale-95"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5">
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

        {/* 4-Card Storage & Metric Monitor Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          <div className="relative overflow-hidden bg-white/95 backdrop-blur-sm p-5 rounded-2xl border border-[#C7D9A8]/70 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group">
            <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-full blur-xl pointer-events-none" />
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-extrabold text-gray-500 uppercase tracking-wider">Registered Clients</p>
                <h3 className="text-3xl font-black text-[#180D45] mt-1 tracking-tight">{clientsCount}</h3>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#180D45]/5 text-[#180D45] flex items-center justify-center shrink-0 group-hover:bg-[#180D45] group-hover:text-white transition-all shadow-xs">
                <Users className="w-6 h-6" />
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
              <span className="font-medium">Active Investor Profiles</span>
              <span className="font-bold text-emerald-600 flex items-center gap-1.5 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Online
              </span>
            </div>
          </div>

          <div className="relative overflow-hidden bg-white/95 backdrop-blur-sm p-5 rounded-2xl border border-[#C7D9A8]/70 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group">
            <div className="absolute top-0 right-0 w-24 h-24 bg-[#84BD3C]/10 rounded-full blur-xl pointer-events-none" />
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-extrabold text-gray-500 uppercase tracking-wider">Policy Documents</p>
                <h3 className="text-3xl font-black text-[#180D45] mt-1 tracking-tight">{totalDocumentsCount}</h3>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#84BD3C]/15 text-[#446A1B] flex items-center justify-center shrink-0 group-hover:bg-[#84BD3C] group-hover:text-[#180D45] transition-all shadow-xs">
                <FileText className="w-6 h-6" />
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
              <span className="font-medium">Stored Policy Bonds</span>
              <span className="font-extrabold text-[#180D45]">
                {storageMetrics ? storageMetrics.b2.usedFormatted : "Calculating..."}
              </span>
            </div>
          </div>

          <div className="relative overflow-hidden bg-white/95 backdrop-blur-sm p-5 rounded-2xl border border-[#C7D9A8]/70 shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="text-[11px] font-extrabold text-gray-500 uppercase tracking-wider">Backblaze B2</p>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-purple-100 text-purple-800 border border-purple-200">
                    10 GB FREE
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="text-2xl font-black text-[#180D45] font-mono">
                    {storageMetrics ? storageMetrics.b2.usedFormatted : "—"}
                  </span>
                  <span className="text-xs text-gray-400 font-semibold">/ 10 GB</span>
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 shadow-xs">
                <Cloud className="w-6 h-6" />
              </div>
            </div>

            <div className="mt-4">
              <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden p-0.5 border border-gray-200/50">
                <div
                  className="bg-gradient-to-r from-purple-500 to-indigo-600 h-1.5 rounded-full transition-all duration-500"
                  style={{ width: `${Math.max(2, Math.min(100, (storageMetrics?.b2.usagePercent || 0) * 10))}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[10px] font-bold text-gray-500">
                <span className="text-purple-700">{storageMetrics?.b2.usagePercent || 0}% Used</span>
                <span className="text-emerald-700">{storageMetrics ? storageMetrics.b2.freeFormatted : "10 GB"} Free</span>
              </div>
            </div>
          </div>

          <div className="relative overflow-hidden bg-white/95 backdrop-blur-sm p-5 rounded-2xl border border-[#C7D9A8]/70 shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="text-[11px] font-extrabold text-gray-500 uppercase tracking-wider">Supabase DB</p>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
                    500 MB FREE
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="text-2xl font-black text-[#180D45] font-mono">
                    {storageMetrics ? storageMetrics.supabase.usedFormatted : "—"}
                  </span>
                  <span className="text-xs text-gray-400 font-semibold">/ 500 MB</span>
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 shadow-xs">
                <Database className="w-6 h-6" />
              </div>
            </div>

            <div className="mt-4">
              <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden p-0.5 border border-gray-200/50">
                <div
                  className="bg-gradient-to-r from-[#84BD3C] to-emerald-600 h-1.5 rounded-full transition-all duration-500"
                  style={{ width: `${Math.max(2, Math.min(100, (storageMetrics?.supabase.usagePercent || 0) * 5))}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[10px] font-bold text-gray-500">
                <span className="text-[#3C6415]">{storageMetrics?.supabase.usagePercent || 0}% Used</span>
                <span className="text-emerald-700">{storageMetrics ? storageMetrics.supabase.freeFormatted : "498 MB"} Free</span>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation Pill Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-gray-200/80 pb-3">
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 p-1 bg-white/90 border border-gray-200/80 rounded-2xl shadow-xs">
            <button
              type="button"
              onClick={() => handleTabSelect("clients")}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "clients"
                  ? "bg-[#180D45] text-white shadow-xs"
                  : "text-gray-500 hover:text-[#180D45] hover:bg-gray-100/60"
              }`}
            >
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">Client Vault</span>
              <span
                className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                  activeTab === "clients" ? "bg-[#84BD3C] text-[#180D45]" : "bg-gray-200 text-gray-700"
                }`}
              >
                {clientsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTabSelect("proposals")}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "proposals"
                  ? "bg-[#180D45] text-white shadow-xs"
                  : "text-gray-500 hover:text-[#180D45] hover:bg-gray-100/60"
              }`}
            >
              <HeartPulse className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#84BD3C]" />
              <span className="truncate">Health Proposals</span>
              {proposalsCount > 0 && (
                <span
                  className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                    activeTab === "proposals" ? "bg-[#84BD3C] text-[#180D45]" : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {proposalsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleTabSelect("life-insurance")}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "life-insurance"
                  ? "bg-[#180D45] text-white shadow-xs"
                  : "text-gray-500 hover:text-[#180D45] hover:bg-gray-100/60"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-blue-400" />
              <span className="truncate">Life Insurance</span>
              {lifeInsuranceCount > 0 && (
                <span
                  className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                    activeTab === "life-insurance" ? "bg-blue-600 text-white" : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {lifeInsuranceCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleTabSelect("bse-star")}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "bse-star"
                  ? "bg-[#180D45] text-white shadow-xs"
                  : "text-gray-500 hover:text-[#180D45] hover:bg-gray-100/60"
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-purple-400" />
              <span className="truncate">Mutual Funds</span>
              {bseStarCount > 0 && (
                <span
                  className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                    activeTab === "bse-star" ? "bg-purple-600 text-white" : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {bseStarCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleTabSelect("feedback")}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "feedback"
                  ? "bg-[#180D45] text-white shadow-xs"
                  : "text-gray-500 hover:text-[#180D45] hover:bg-gray-100/60"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#84BD3C]" />
              <span className="truncate">Awareness Program</span>
              {feedbackCount > 0 && (
                <span
                  className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                    activeTab === "feedback" ? "bg-[#84BD3C] text-[#180D45]" : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {feedbackCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleTabSelect("audit")}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "audit"
                  ? "bg-[#180D45] text-white shadow-xs"
                  : "text-gray-500 hover:text-[#180D45] hover:bg-gray-100/60"
              }`}
            >
              <History className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">Audit Logs</span>
            </button>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                fetchStorageMetrics(true);
                fetchBadgeCounts();
                if (activeTab === "clients") setClientRefreshSignal((n) => n + 1);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-bold text-gray-600 hover:text-[#180D45] hover:border-gray-300 transition shadow-2xs cursor-pointer"
              title="Refresh Storage & Records"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingMetrics ? "animate-spin text-[#84BD3C]" : ""}`} />
              <span>Sync Metrics</span>
            </button>
          </div>
        </div>

        {activeTab === "clients" && (
          <ClientVaultTab
            authToken={authToken}
            handleSessionExpired={handleSessionExpired}
            showFeedback={showFeedback}
            onSummaryChange={handleClientSummaryChange}
            onStorageChanged={() => fetchStorageMetrics(true)}
            refreshSignal={clientRefreshSignal}
          />
        )}

        {activeTab === "proposals" && (
          <HealthInsuranceProposalsTab
            authToken={authToken}
            handleSessionExpired={handleSessionExpired}
            showFeedback={showFeedback}
            onTotalCountChange={setProposalsCount}
          />
        )}

        {activeTab === "life-insurance" && (
          <LifeInsuranceProposalsTab
            authToken={authToken}
            handleSessionExpired={handleSessionExpired}
            showFeedback={showFeedback}
            onTotalCountChange={setLifeInsuranceCount}
          />
        )}

        {activeTab === "bse-star" && (
          <BseStarAccountsTab
            authToken={authToken}
            handleSessionExpired={handleSessionExpired}
            showFeedback={showFeedback}
            onTotalCountChange={setBseStarCount}
          />
        )}

        {activeTab === "feedback" && (
          <ProgramFeedbackTab
            authToken={authToken}
            handleSessionExpired={handleSessionExpired}
            showFeedback={showFeedback}
            onTotalCountChange={setFeedbackCount}
          />
        )}

        {activeTab === "audit" && (
          <AuditLogsTab
            authToken={authToken}
            handleSessionExpired={handleSessionExpired}
            showFeedback={showFeedback}
            onStorageChanged={() => fetchStorageMetrics(true)}
          />
        )}
      </main>
    </div>
  );
}
