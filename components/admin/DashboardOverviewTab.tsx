"use client";

import React from "react";
import {
  Users,
  FileText,
  Cloud,
  Database,
  HeartPulse,
  ShieldCheck,
  TrendingUp,
  Sparkles,
  ArrowRight,
  Clock,
  Activity,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import type { AdminTab, StorageMetrics, FormsSummaryMap } from "./AdminDashboardView";

interface DashboardOverviewTabProps {
  isActive?: boolean;
  isLoadingCounts?: boolean;
  clientsCount: number;
  totalDocumentsCount: number;
  storageMetrics: StorageMetrics | null;
  formsSummary: FormsSummaryMap | null;
  counts: {
    proposals: number;
    lifeInsurance: number;
    bseStar: number;
    feedback: number;
  };
  onNavigate: (tab: AdminTab) => void;
}

export function DashboardOverviewTab({
  isActive = true,
  isLoadingCounts = false,
  clientsCount,
  totalDocumentsCount,
  storageMetrics,
  formsSummary,
  counts,
  onNavigate,
}: DashboardOverviewTabProps) {
  const totalLeads =
    counts.proposals + counts.lifeInsurance + counts.bseStar + counts.feedback;

  const chartData = [
    { name: "Health", count: counts.proposals, color: "#84BD3C" },
    { name: "Life & Term", count: counts.lifeInsurance, color: "#2563EB" },
    { name: "Mutual Funds", count: counts.bseStar, color: "#7C3AED" },
    { name: "Participants", count: counts.feedback, color: "#180D45" },
  ];

  const moduleCards: Array<{
    tab: AdminTab;
    title: string;
    count: number;
    icon: React.ComponentType<{ className?: string }>;
    badgeClass: string;
    latest?: { name: string; status: string; createdAt: string } | null;
  }> = [
    {
      tab: "proposals",
      title: "Health Insurance Proposals",
      count: counts.proposals,
      icon: HeartPulse,
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      latest: formsSummary?.health?.latestSubmission,
    },
    {
      tab: "life-insurance",
      title: "Life & Term Insurance",
      count: counts.lifeInsurance,
      icon: ShieldCheck,
      badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
      latest: formsSummary?.term?.latestSubmission,
    },
    {
      tab: "bse-star",
      title: "Mutual Funds (BSE STAR)",
      count: counts.bseStar,
      icon: TrendingUp,
      badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
      latest: formsSummary?.mutual_funds?.latestSubmission,
    },
    {
      tab: "feedback",
      title: "Participants Form",
      count: counts.feedback,
      icon: Sparkles,
      badgeClass: "bg-[#F3F7EB] text-[#3C6415] border-[#C7D9A8]",
      latest: formsSummary?.program_participants?.latestSubmission,
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Real-Time Storage & Vault KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        {/* Registered Clients */}
        <div
          onClick={() => onNavigate("clients")}
          className="relative overflow-hidden bg-white p-5 rounded-2xl border border-[#C7D9A8]/70 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-extrabold text-gray-500 uppercase tracking-wider">
                Registered Clients
              </p>
              <h3 className="text-3xl font-black text-[#180D45] mt-1 tracking-tight">
                {isLoadingCounts && clientsCount === 0 ? "—" : clientsCount}
              </h3>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#180D45]/5 text-[#180D45] flex items-center justify-center shrink-0 group-hover:bg-[#180D45] group-hover:text-white transition-all">
              <Users className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
            <span className="font-medium">Active Investor Profiles</span>
            <span className="font-bold text-emerald-600 flex items-center gap-1.5 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live
            </span>
          </div>
        </div>

        {/* Policy Documents */}
        <div
          onClick={() => onNavigate("clients")}
          className="relative overflow-hidden bg-white p-5 rounded-2xl border border-[#C7D9A8]/70 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-extrabold text-gray-500 uppercase tracking-wider">
                Policy Documents
              </p>
              <h3 className="text-3xl font-black text-[#180D45] mt-1 tracking-tight">
                {isLoadingCounts && totalDocumentsCount === 0 ? "—" : totalDocumentsCount}
              </h3>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#84BD3C]/15 text-[#446A1B] flex items-center justify-center shrink-0 group-hover:bg-[#84BD3C] group-hover:text-[#180D45] transition-all">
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

        {/* Backblaze B2 Real-Time Storage */}
        <div className="relative overflow-hidden bg-white p-5 rounded-2xl border border-[#C7D9A8]/70 shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1.5">
                <p className="text-[11px] font-extrabold text-gray-500 uppercase tracking-wider">
                  Backblaze B2
                </p>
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
            <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
              <Cloud className="w-6 h-6" />
            </div>
          </div>

          <div className="mt-4">
            <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden p-0.5 border border-gray-200/50">
              <div
                className="bg-gradient-to-r from-purple-500 to-indigo-600 h-1.5 rounded-full transition-all duration-500"
                style={{
                  width: `${
                    storageMetrics?.b2.usagePercent
                      ? Math.max(2, Math.min(100, storageMetrics.b2.usagePercent))
                      : 0
                  }%`,
                }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[10px] font-bold text-gray-500">
              <span className="text-purple-700">{storageMetrics?.b2.usagePercent || 0}% Used</span>
              <span className="text-emerald-700">
                {storageMetrics ? storageMetrics.b2.freeFormatted : "10 GB"} Free
              </span>
            </div>
          </div>
        </div>

        {/* Supabase Database Real-Time Storage */}
        <div className="relative overflow-hidden bg-white p-5 rounded-2xl border border-[#C7D9A8]/70 shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1.5">
                <p className="text-[11px] font-extrabold text-gray-500 uppercase tracking-wider">
                  Supabase DB
                </p>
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
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Database className="w-6 h-6" />
            </div>
          </div>

          <div className="mt-4">
            <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden p-0.5 border border-gray-200/50">
              <div
                className="bg-gradient-to-r from-[#84BD3C] to-emerald-600 h-1.5 rounded-full transition-all duration-500"
                style={{
                  width: `${
                    storageMetrics?.supabase.usagePercent
                      ? Math.max(2, Math.min(100, storageMetrics.supabase.usagePercent))
                      : 0
                  }%`,
                }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[10px] font-bold text-gray-500">
              <span className="text-[#3C6415]">{storageMetrics?.supabase.usagePercent || 0}% Used</span>
              <span className="text-emerald-700">
                {storageMetrics ? storageMetrics.supabase.freeFormatted : "498 MB"} Free
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Analytics Chart + Database Row Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-[#C7D9A8]/70 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-black text-[#180D45] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#84BD3C]" />
                <span>Real-Time Submissions Breakdown</span>
              </h3>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Total active form submissions across all modules:{" "}
                <strong className="text-[#180D45]">
                  {isLoadingCounts && totalLeads === 0 ? "—" : totalLeads}
                </strong>
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Analytics
            </span>
          </div>

          <div className="h-64 w-full min-w-0">
            {isActive && (
              <ResponsiveContainer width="100%" height={256}>
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fontWeight: 700, fill: "#374151" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#6B7280" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(132, 189, 60, 0.08)" }}
                    formatter={(value) => [value ?? 0, "Submissions"]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E5E7EB",
                      boxShadow: "0 8px 24px -4px rgba(24, 13, 69, 0.08)",
                      fontSize: "12px",
                      fontWeight: 700,
                    }}
                  />
                  <Bar dataKey="count" radius={[10, 10, 0, 0]} maxBarSize={56}>
                    {chartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Supabase & B2 Live Table Breakdown */}
        <div className="bg-white p-5 rounded-2xl border border-[#C7D9A8]/70 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <h3 className="text-sm font-black text-[#180D45]">Infrastructure Health</h3>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Real-time database rows &amp; cloud storage usage
            </p>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAFBF7] border border-gray-100">
              <span className="font-semibold text-gray-600">B2 Stored Files</span>
              <span className="font-black text-[#180D45]">{storageMetrics?.b2.fileCount ?? "—"}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAFBF7] border border-gray-100">
              <span className="font-semibold text-gray-600">Vault Client Rows</span>
              <span className="font-black text-[#180D45]">
                {storageMetrics?.supabase.tableCounts?.clients ?? clientsCount}
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAFBF7] border border-gray-100">
              <span className="font-semibold text-gray-600">Audit Log Rows</span>
              <span className="font-black text-[#180D45]">
                {storageMetrics?.supabase.tableCounts?.auditLogs ?? "—"}
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAFBF7] border border-gray-100">
              <span className="font-semibold text-gray-600">Total DB Rows</span>
              <span className="font-black text-[#3C6415]">
                {storageMetrics?.supabase.tableCounts?.totalRows ?? "—"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("audit")}
            className="w-full py-2.5 px-4 rounded-xl bg-[#180D45] hover:bg-[#25156B] text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <span>View Audit Logs</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#84BD3C]" />
          </button>
        </div>
      </div>

      {/* 3. Form Modules Quick-Access Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {moduleCards.map((mod) => {
          const Icon = mod.icon;
          return (
            <div
              key={mod.tab}
              onClick={() => onNavigate(mod.tab)}
              className="bg-white p-5 rounded-2xl border border-gray-200/90 hover:border-[#84BD3C] shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between space-y-4 group"
            >
              <div className="flex items-start justify-between gap-2">
                <div className={`p-2.5 rounded-xl border ${mod.badgeClass}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-2xl font-black text-[#180D45]">
                  {isLoadingCounts && mod.count === 0 ? "—" : mod.count}
                </span>
              </div>

              <div>
                <h4 className="text-xs font-black text-[#180D45] group-hover:text-[#3C6415] transition-colors">
                  {mod.title}
                </h4>
                {mod.latest ? (
                  <p className="text-[11px] text-gray-500 mt-1 flex items-center gap-1 truncate">
                    <Clock className="w-3 h-3 text-gray-400 shrink-0" />
                    <span className="truncate">
                      Latest: <strong className="text-gray-700">{mod.latest.name}</strong> ({mod.latest.status || "New"})
                    </span>
                  </p>
                ) : (
                  <p className="text-[11px] text-gray-400 mt-1">No submissions yet</p>
                )}
              </div>

              <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[11px] font-bold text-[#180D45] group-hover:text-[#3C6415]">
                <span>Manage Records</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
