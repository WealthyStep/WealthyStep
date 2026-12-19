"use client";

import { Calendar, X } from "lucide-react";

export type DatePreset = "all" | "today" | "yesterday" | "7d" | "30d" | "month" | "custom";

export interface DateFilterValue {
  preset: DatePreset;
  fromDate: string; // YYYY-MM-DD in local time
  toDate: string;   // YYYY-MM-DD in local time
}

export const INITIAL_DATE_FILTER: DateFilterValue = {
  preset: "all",
  fromDate: "",
  toDate: "",
};

/**
 * Formats a Date into a local calendar YYYY-MM-DD string (avoids UTC midnight shift in IST).
 */
export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getPresetBounds(preset: DatePreset): { from: string; to: string } {
  const now = new Date();
  const todayKey = toLocalDateKey(now);

  switch (preset) {
    case "today":
      return { from: todayKey, to: todayKey };
    case "yesterday": {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      const yKey = toLocalDateKey(y);
      return { from: yKey, to: yKey };
    }
    case "7d": {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      return { from: toLocalDateKey(start), to: todayKey };
    }
    case "30d": {
      const start = new Date(now);
      start.setDate(start.getDate() - 29);
      return { from: toLocalDateKey(start), to: todayKey };
    }
    case "month": {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { from: toLocalDateKey(start), to: todayKey };
    }
    default:
      return { from: "", to: "" };
  }
}

/**
 * Returns true if the record's ISO/timestamp string falls within the active DateFilterValue.
 */
export function matchesDateFilter(
  dateStr: string | null | undefined,
  filter: DateFilterValue
): boolean {
  if (filter.preset === "all") return true;

  if (!dateStr) return false;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return false;

  const recordKey = toLocalDateKey(parsed);
  const bounds =
    filter.preset === "custom"
      ? { from: filter.fromDate, to: filter.toDate }
      : getPresetBounds(filter.preset);

  if (bounds.from && recordKey < bounds.from) return false;
  if (bounds.to && recordKey > bounds.to) return false;
  return true;
}

interface DateFilterControlsProps {
  value: DateFilterValue;
  onChange: (next: DateFilterValue) => void;
  className?: string;
}

export function DateFilterControls({
  value,
  onChange,
  className = "",
}: DateFilterControlsProps) {
  const isActive = value.preset !== "all";

  const handlePresetChange = (preset: DatePreset) => {
    if (preset === "all") {
      onChange(INITIAL_DATE_FILTER);
      return;
    }
    if (preset === "custom") {
      const today = toLocalDateKey(new Date());
      onChange({
        preset: "custom",
        fromDate: value.fromDate || today,
        toDate: value.toDate || today,
      });
      return;
    }
    const bounds = getPresetBounds(preset);
    onChange({
      preset,
      fromDate: bounds.from,
      toDate: bounds.to,
    });
  };

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <div className="relative inline-flex items-center">
        <Calendar className="w-3.5 h-3.5 text-gray-400 absolute left-3 pointer-events-none" />
        <select
          aria-label="Filter by date"
          value={value.preset}
          onChange={(e) => handlePresetChange(e.target.value as DatePreset)}
          className={`h-10 pl-8 pr-3 rounded-xl border text-xs font-bold focus:outline-none focus:border-[#180D45] cursor-pointer transition-colors ${
            isActive
              ? "border-[#84BD3C] bg-[#F3F7EB] text-[#180D45]"
              : "border-gray-200 bg-white text-gray-700"
          }`}
        >
          <option value="all">Date: All Time</option>
          <option value="today">Today</option>
          <option value="yesterday">Yesterday</option>
          <option value="7d">Last 7 Days</option>
          <option value="30d">Last 30 Days</option>
          <option value="month">This Month</option>
          <option value="custom">Custom Range</option>
        </select>
      </div>

      {value.preset === "custom" && (
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="date"
            aria-label="From date"
            value={value.fromDate}
            max={value.toDate || undefined}
            onChange={(e) =>
              onChange({
                preset: "custom",
                fromDate: e.target.value,
                toDate: value.toDate,
              })
            }
            className="h-10 px-2.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 focus:outline-none focus:border-[#180D45]"
          />
          <span className="text-[11px] font-bold text-gray-400">to</span>
          <input
            type="date"
            aria-label="To date"
            value={value.toDate}
            min={value.fromDate || undefined}
            onChange={(e) =>
              onChange({
                preset: "custom",
                fromDate: value.fromDate,
                toDate: e.target.value,
              })
            }
            className="h-10 px-2.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 focus:outline-none focus:border-[#180D45]"
          />
        </div>
      )}

      {isActive && (
        <button
          type="button"
          onClick={() => onChange(INITIAL_DATE_FILTER)}
          className="inline-flex items-center gap-1 h-10 px-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-[11px] font-bold text-gray-600 cursor-pointer"
          title="Clear date filter"
        >
          <X className="w-3.5 h-3.5" />
          <span>Clear</span>
        </button>
      )}
    </div>
  );
}
