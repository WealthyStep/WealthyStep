"use client";

import React from "react";
import {
  LayoutDashboard,
  Users,
  HeartPulse,
  ShieldCheck,
  TrendingUp,
  Sparkles,
  History,
  X,
  ExternalLink,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import type { AdminTab } from "./AdminDashboardView";

interface NavItem {
  id: AdminTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  accent?: string;
}

interface AdminSidebarProps {
  activeTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  counts: {
    clients: number;
    proposals: number;
    lifeInsurance: number;
    bseStar: number;
    feedback: number;
  };
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  isDesktopOpen?: boolean;
  onToggleDesktop?: () => void;
  realtimeStatus?: "connecting" | "live" | "error";
}

export function AdminSidebar({
  activeTab,
  onSelectTab,
  counts,
  isMobileOpen,
  onCloseMobile,
  isDesktopOpen = true,
  onToggleDesktop,
  realtimeStatus = "connecting",
}: AdminSidebarProps) {
  const mainItems: NavItem[] = [
    { id: "overview", label: "Dashboard", icon: LayoutDashboard },
    { id: "clients", label: "Client Vault", icon: Users, badge: counts.clients },
  ];

  const formItems: NavItem[] = [
    { id: "proposals", label: "Health Proposals", icon: HeartPulse, badge: counts.proposals },
    { id: "life-insurance", label: "Life Proposals", icon: ShieldCheck, badge: counts.lifeInsurance },
    { id: "bse-star", label: "Mutual Funds", icon: TrendingUp, badge: counts.bseStar },
    { id: "feedback", label: "Participants Form", icon: Sparkles, badge: counts.feedback },
  ];

  const systemItems: NavItem[] = [
    { id: "audit", label: "Audit Logs", icon: History },
  ];

  const renderGroup = (title: string, items: NavItem[], collapsed: boolean) => (
    <div className="space-y-1">
      {collapsed ? (
        <div className="h-px bg-white/10 mx-2 my-2" aria-hidden="true" />
      ) : (
        <p className="px-3 text-[10px] font-black uppercase tracking-widest text-white/40">
          {title}
        </p>
      )}
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        const tooltipText =
          typeof item.badge === "number" ? `${item.label} (${item.badge})` : item.label;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onSelectTab(item.id);
              onCloseMobile();
            }}
            title={collapsed ? tooltipText : undefined}
            aria-label={item.label}
            className={`w-full flex items-center ${
              collapsed ? "justify-center px-0 py-2.5" : "justify-between gap-2.5 px-3 py-2.5"
            } rounded-xl text-xs font-bold transition-all cursor-pointer relative ${
              isActive
                ? "bg-[#84BD3C] text-[#180D45] shadow-md"
                : "text-white/75 hover:text-white hover:bg-white/10"
            }`}
          >
            <span className={`flex items-center ${collapsed ? "justify-center" : "gap-2.5 min-w-0"}`}>
              <Icon className={`w-4.5 h-4.5 shrink-0 ${isActive ? "text-[#180D45]" : "text-[#84BD3C]"}`} />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </span>
            {!collapsed && typeof item.badge === "number" && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                  isActive
                    ? "bg-[#180D45] text-white"
                    : "bg-white/15 text-white/90"
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex flex-col h-full bg-[#180D45] text-white select-none">
      {/* Brand Header */}
      <div
        className={`h-16 flex items-center border-b border-white/10 shrink-0 ${
          collapsed ? "justify-center px-2" : "justify-between px-4"
        }`}
      >
        {collapsed ? (
          <button
            type="button"
            onClick={onToggleDesktop}
            className="w-9 h-9 rounded-xl bg-[#84BD3C] text-[#180D45] flex items-center justify-center font-black text-sm shadow-sm hover:brightness-105 transition cursor-pointer"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            WS
          </button>
        ) : (
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#84BD3C] text-[#180D45] flex items-center justify-center font-black text-sm shadow-sm">
              WS
            </div>
            <div>
              <div className="font-black text-sm tracking-tight text-white leading-tight">
                Wealthy Step<span className="text-[#84BD3C]">™</span>
              </div>
              <div className="text-[10px] font-semibold text-white/50 tracking-wider uppercase">
                Admin Console
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>

        {!collapsed && onToggleDesktop && (
          <button
            type="button"
            onClick={onToggleDesktop}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <nav className={`flex-1 overflow-y-auto ${collapsed ? "px-2.5 py-4 space-y-3" : "px-3 py-5 space-y-6"}`}>
        {renderGroup("Overview & Vault", mainItems, collapsed)}
        {renderGroup("Client Forms", formItems, collapsed)}
        {renderGroup("Compliance & Logs", systemItems, collapsed)}
      </nav>

      {/* Bottom Live Indicator & Public Site Link */}
      <div className={`border-t border-white/10 space-y-2.5 shrink-0 ${collapsed ? "p-2.5" : "p-3"}`}>
        {collapsed && onToggleDesktop && (
          <button
            type="button"
            onClick={onToggleDesktop}
            className="w-full flex items-center justify-center p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/75 hover:text-white transition-colors cursor-pointer"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        )}

        <div
          className={`rounded-xl bg-white/5 border border-white/10 flex items-center text-[11px] ${
            collapsed ? "justify-center py-2.5 px-0" : "justify-between px-3 py-2"
          }`}
          title={
            collapsed
              ? `Realtime Sync: ${
                  realtimeStatus === "live"
                    ? "Live"
                    : realtimeStatus === "error"
                      ? "Reconnecting"
                      : "Connecting"
                }`
              : undefined
          }
        >
          {!collapsed && <span className="text-white/70 font-semibold">Realtime Sync</span>}
          {realtimeStatus === "live" ? (
            <span className="inline-flex items-center gap-1.5 text-[#84BD3C] font-bold">
              <span className="w-2 h-2 rounded-full bg-[#84BD3C] animate-pulse" />
              {!collapsed && "Live"}
            </span>
          ) : realtimeStatus === "error" ? (
            <span className="inline-flex items-center gap-1.5 text-amber-300 font-bold">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              {!collapsed && "Reconnecting"}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-white/60 font-bold">
              <span className="w-2 h-2 rounded-full bg-white/40 animate-pulse" />
              {!collapsed && "Connecting"}
            </span>
          )}
        </div>

        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          title={collapsed ? "Open Live Website" : undefined}
          className={`w-full flex items-center justify-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white/85 text-[11px] font-bold transition-colors ${
            collapsed ? "p-2.5" : "px-3 py-2"
          }`}
        >
          {!collapsed && <span>Open Live Website</span>}
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </a>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar (Expanded or Icon-Only Rail) */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen border-r border-[#180D45]/10 transition-all duration-200 ease-in-out overflow-hidden ${
          isDesktopOpen ? "w-64" : "w-[72px]"
        }`}
      >
        {renderSidebarContent(!isDesktopOpen)}
      </aside>

      {/* Mobile Drawer Overlay */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[82vw] h-full z-10 shadow-2xl">
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}
    </>
  );
}
