"use client";

import { Menu, RefreshCw, LogOut, ShieldCheck, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { AdminTab } from "./AdminDashboardView";

const TAB_TITLES: Record<AdminTab, { title: string; subtitle: string }> = {
  overview: {
    title: "Executive Dashboard",
    subtitle: "Real-time storage monitors, client metrics, and live form analytics",
  },
  clients: {
    title: "Client Vault",
    subtitle: "Manage investor profiles and encrypted Backblaze B2 policy documents",
  },
  proposals: {
    title: "Health Insurance Proposals",
    subtitle: "Track health insurance applications, medical alerts, notes, and Excel exports",
  },
  "life-insurance": {
    title: "Life & Term Insurance",
    subtitle: "Review life/term proposals, KYC documents, nominees, and follow-up notes",
  },
  "bse-star": {
    title: "Mutual Funds (BSE STAR)",
    subtitle: "Manage mutual fund account openings, KYC status, bank details, and nominees",
  },
  feedback: {
    title: "Participants Form",
    subtitle: "Awareness program attendees, QR sharing, WhatsApp follow-ups, and notes",
  },
  audit: {
    title: "Audit Logs",
    subtitle: "System security, document access, and retention compliance trail",
  },
};

interface AdminNavbarProps {
  activeTab: AdminTab;
  adminEmail: string;
  isSyncing: boolean;
  onOpenMobileSidebar: () => void;
  isDesktopSidebarOpen?: boolean;
  onToggleDesktopSidebar?: () => void;
  onSyncMetrics: () => void;
  onLogout: () => void;
}

export function AdminNavbar({
  activeTab,
  adminEmail,
  isSyncing,
  onOpenMobileSidebar,
  isDesktopSidebarOpen = true,
  onToggleDesktopSidebar,
  onSyncMetrics,
  onLogout,
}: AdminNavbarProps) {
  const meta = TAB_TITLES[activeTab] || TAB_TITLES.overview;

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-gray-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 shadow-2xs">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="lg:hidden p-2 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-100 cursor-pointer"
          aria-label="Open menu"
        >
          <Menu className="w-4.5 h-4.5" />
        </button>

        {onToggleDesktopSidebar && (
          <button
            type="button"
            onClick={onToggleDesktopSidebar}
            className="hidden lg:inline-flex p-2 rounded-xl border border-gray-200 text-gray-700 hover:text-[#180D45] hover:bg-gray-100 transition cursor-pointer"
            title={isDesktopSidebarOpen ? "Close sidebar" : "Open sidebar"}
            aria-label={isDesktopSidebarOpen ? "Close sidebar" : "Open sidebar"}
          >
            {isDesktopSidebarOpen ? (
              <PanelLeftClose className="w-4.5 h-4.5" />
            ) : (
              <PanelLeftOpen className="w-4.5 h-4.5" />
            )}
          </button>
        )}

        <div className="hidden sm:flex w-9 h-9 rounded-xl bg-[#F3F7EB] text-[#3C6415] items-center justify-center shrink-0">
          <ShieldCheck className="w-4.5 h-4.5" />
        </div>

        <div className="min-w-0">
          <h1 className="font-black text-sm sm:text-base text-[#180D45] truncate">
            {meta.title}
          </h1>
          <p className="hidden md:block text-[11px] text-gray-500 truncate">
            {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onSyncMetrics}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAFBF7] border border-gray-200 text-xs font-bold text-gray-700 hover:text-[#180D45] hover:border-gray-300 transition cursor-pointer"
          title="Refresh Real-Time Metrics"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin text-[#84BD3C]" : "text-[#446A1B]"}`} />
          <span className="hidden sm:inline">Sync</span>
        </button>

        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-700">
          <div className="w-5 h-5 rounded-md bg-[#180D45] text-[#84BD3C] font-black flex items-center justify-center text-[10px]">
            A
          </div>
          <span className="font-medium max-w-[160px] truncate">{adminEmail}</span>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold transition-all cursor-pointer active:scale-95"
          title="Sign out"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
}
