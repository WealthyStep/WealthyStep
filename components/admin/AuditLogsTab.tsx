"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { RefreshCw, Trash2, X, ChevronLeft, ChevronRight, AlertCircle } from "lucide-react";
import { adminFetch } from "@/lib/admin-fetch";
import {
  DateFilterControls,
  DateFilterValue,
  INITIAL_DATE_FILTER,
  matchesDateFilter,
} from "./DateFilterControls";

export interface AuditLogRecord {
  id: string;
  actor: string;
  action: string;
  target_type: string;
  target_id?: string | null;
  details?: Record<string, any>;
  ip_address?: string | null;
  created_at: string;
}

interface AuditLogsTabProps {
  authToken: string | null;
  handleSessionExpired: () => void;
  showFeedback: (type: "success" | "error", message: string) => void;
  onStorageChanged?: () => void;
}

export function AuditLogsTab({
  authToken,
  handleSessionExpired,
  showFeedback,
  onStorageChanged,
}: AuditLogsTabProps) {
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [auditDateFilter, setAuditDateFilter] = useState<DateFilterValue>(INITIAL_DATE_FILTER);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotalPages, setAuditTotalPages] = useState(1);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);

  const [isPurgeModalOpen, setIsPurgeModalOpen] = useState(false);
  const [purgeOption, setPurgeOption] = useState<number>(30);
  const [isPurgingLogs, setIsPurgingLogs] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const getAuthHeaders = useCallback(
    (additional: Record<string, string> = {}) => {
      const headers: Record<string, string> = { ...additional };
      if (authToken && authToken !== "cookie-authenticated") {
        headers["Authorization"] = `Bearer ${authToken}`;
      }
      return headers;
    },
    [authToken]
  );

  const fetchAuditLogs = useCallback(
    async (page: number = 1, silent = false) => {
      if (!authToken) return;
      if (!silent) {
        setIsLoadingAudit(true);
        setFetchError(null);
      }
      try {
        const res = await adminFetch(
          `/api/admin/audit-logs/?page=${page}&limit=25`,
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
        if (res.ok && data.logs) {
          setFetchError(null);
          setAuditLogs(data.logs);
          setAuditPage(data.pagination.page);
          setAuditTotalPages(data.pagination.totalPages || 1);
        } else {
          const msg = data.error || "Failed to load audit logs.";
          if (!silent) setFetchError(msg);
          showFeedback("error", msg);
        }
      } catch {
        const msg = "Error loading audit records.";
        if (!silent) setFetchError(msg);
        showFeedback("error", msg);
      } finally {
        setIsLoadingAudit(false);
      }
    },
    [authToken, getAuthHeaders, handleSessionExpired, showFeedback]
  );

  useEffect(() => {
    if (authToken) {
      queueMicrotask(() => {
        void fetchAuditLogs(1);
      });
    }
  }, [authToken, fetchAuditLogs]);

  const filteredAuditLogs = useMemo(
    () => auditLogs.filter((log) => matchesDateFilter(log.created_at, auditDateFilter)),
    [auditLogs, auditDateFilter]
  );

  const handlePurgeOldLogs = async (days: number = 0) => {
    if (!authToken) return;

    setIsPurgingLogs(true);
    try {
      const res = await fetch("/api/admin/audit-logs/cleanup/", {
        method: "POST",
        headers: getAuthHeaders({ "Content-Type": "application/json" }),
        credentials: "include",
        body: JSON.stringify(days === 0 ? { all: true } : { days }),
      });

      if (res.status === 401) {
        handleSessionExpired();
        return;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to purge audit records.");

      showFeedback("success", data.message || "Audit records cleared successfully.");
      setIsPurgeModalOpen(false);
      fetchAuditLogs(1);
      onStorageChanged?.();
    } catch (err: any) {
      showFeedback("error", err.message || "Failed to clear audit records.");
    } finally {
      setIsPurgingLogs(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Clean Up Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-gray-200/80">
        <div>
          <h3 className="text-sm font-extrabold text-[#180D45]">System Access &amp; Document Audit Trail</h3>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Automated storage optimization active: 30-day retention keeps Supabase DB well within the 500 MB free quota.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <DateFilterControls value={auditDateFilter} onChange={setAuditDateFilter} />

          <button
            type="button"
            onClick={() => setIsPurgeModalOpen(true)}
            disabled={isPurgingLogs}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold transition-all cursor-pointer"
            title="Purge or clear audit records"
          >
            <Trash2 className="w-3.5 h-3.5 text-red-600" />
            <span>Purge Audit Logs</span>
          </button>

          <button
            type="button"
            onClick={() => fetchAuditLogs(auditPage)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#180D45] text-white text-xs font-bold hover:bg-[#25156B] transition-all cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingAudit ? "animate-spin text-[#84BD3C]" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white border border-[#C7D9A8]/70 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-700">
            <thead className="bg-[#FAFBF7] border-b border-gray-200 uppercase text-[10px] font-extrabold text-gray-500 tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Timestamp (IST)</th>
                <th className="py-3.5 px-4">Actor</th>
                <th className="py-3.5 px-4">Action</th>
                <th className="py-3.5 px-4">Target Type</th>
                <th className="py-3.5 px-4">IP Address</th>
                <th className="py-3.5 px-4">Activity Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoadingAudit ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    <RefreshCw className="w-6 h-6 animate-spin text-[#84BD3C] mx-auto mb-2" />
                    <span>Loading audit records...</span>
                  </td>
                </tr>
              ) : fetchError ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-red-700 bg-red-50/40">
                    <AlertCircle className="w-7 h-7 text-red-500 mx-auto mb-2" />
                    <p className="font-bold text-xs">{fetchError}</p>
                    <button
                      type="button"
                      onClick={() => void fetchAuditLogs(auditPage, false)}
                      className="mt-3 px-4 py-1.5 rounded-lg bg-[#180D45] text-white text-xs font-bold hover:bg-[#2a1a6e] transition cursor-pointer"
                    >
                      Retry Loading
                    </button>
                  </td>
                </tr>
              ) : filteredAuditLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    No audit log records found.
                  </td>
                </tr>
              ) : (
                filteredAuditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono text-[11px] text-gray-500 whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-4 font-bold text-[#180D45] max-w-[160px] truncate">
                      {log.actor}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                          log.action.includes("DELETE")
                            ? "bg-red-100 text-red-800 border border-red-200"
                            : log.action.includes("UPLOAD") || log.action.includes("CREATE")
                            ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                            : "bg-blue-100 text-blue-800 border border-blue-200"
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 uppercase text-[10px] text-gray-500 font-bold">
                      {log.target_type}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-gray-500">
                      {log.ip_address || "—"}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-gray-600 max-w-xs truncate">
                      {JSON.stringify(log.details)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Audit Pagination */}
        {auditTotalPages > 1 && (
          <div className="p-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <span className="font-medium">
              Page {auditPage} of {auditTotalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => fetchAuditLogs(auditPage - 1)}
                disabled={auditPage <= 1 || isLoadingAudit}
                className="p-2 border border-gray-200 rounded-xl hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => fetchAuditLogs(auditPage + 1)}
                disabled={auditPage >= auditTotalPages || isLoadingAudit}
                className="p-2 border border-gray-200 rounded-xl hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Purge Audit Logs Modal */}
      {isPurgeModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[70] flex items-center justify-center p-3 sm:p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-gray-100 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3.5 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shadow-2xs">
                  <Trash2 className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base text-[#180D45]">Purge &amp; Clean Audit Trail</h3>
                  <p className="text-[11px] text-gray-500">Select which audit records to permanently remove.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPurgeModalOpen(false)}
                className="p-1 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 pt-1">
              {[
                {
                  days: 0,
                  title: "Clear All Audit Logs (100% Wipe)",
                  desc: "Deletes all historical access records, token generation logs, and expired OTPs immediately.",
                },
                {
                  days: 7,
                  title: "Purge Logs Older than 7 Days",
                  desc: "Retains this week's records and removes everything older.",
                },
                {
                  days: 30,
                  title: "Purge Logs Older than 30 Days",
                  desc: "Standard monthly archive pruning to free up database storage.",
                },
              ].map((opt) => (
                <label
                  key={opt.days}
                  onClick={() => setPurgeOption(opt.days)}
                  className={`flex items-start gap-3 p-3.5 rounded-2xl border transition-all cursor-pointer select-none ${
                    purgeOption === opt.days
                      ? "border-red-500 bg-red-50/60 shadow-xs ring-1 ring-red-400/30"
                      : "border-gray-200 hover:border-gray-300 bg-white"
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    <div
                      className={`w-4 h-4 rounded-full border flex items-center justify-center transition-all ${
                        purgeOption === opt.days
                          ? "border-red-600 bg-red-600"
                          : "border-gray-300 bg-white"
                      }`}
                    >
                      {purgeOption === opt.days && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-gray-900">{opt.title}</div>
                    <div className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">{opt.desc}</div>
                  </div>
                </label>
              ))}
            </div>

            <div className="pt-3 flex gap-2 sm:gap-2.5 items-center">
              <button
                type="button"
                onClick={() => setIsPurgeModalOpen(false)}
                className="flex-1 min-h-[44px] py-2.5 px-3 sm:px-4 rounded-xl border border-gray-200 text-gray-600 text-xs sm:text-sm font-bold hover:bg-gray-50 transition cursor-pointer flex items-center justify-center whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handlePurgeOldLogs(purgeOption)}
                disabled={isPurgingLogs}
                className="flex-1 min-h-[44px] py-2.5 px-3 sm:px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md disabled:opacity-60 whitespace-nowrap"
              >
                {isPurgingLogs ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
                    <span>Purging...</span>
                  </>
                ) : (
                  <span>Confirm &amp; Purge</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
