"use client";

import React from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";

interface SensitiveFieldToggleProps {
  maskedValue: string;
  fullValue?: string | null;
  isRevealed: boolean;
  isLoading?: boolean;
  onReveal: () => void;
  onHide: () => void;
  valueClassName?: string;
}

export function SensitiveFieldToggle({
  maskedValue,
  fullValue,
  isRevealed,
  isLoading = false,
  onReveal,
  onHide,
  valueClassName = "font-mono font-bold text-[#180D45]",
}: SensitiveFieldToggleProps) {
  const displayValue = isRevealed && fullValue ? fullValue : maskedValue;
  const isEmpty = !displayValue || displayValue === "—" || displayValue === "Not provided";

  if (isEmpty) {
    return <span className="text-gray-400 italic">Not provided</span>;
  }

  return (
    <span className="inline-flex items-center gap-1.5 flex-wrap">
      <span className={valueClassName}>{displayValue}</span>
      <button
        type="button"
        onClick={isRevealed ? onHide : onReveal}
        disabled={isLoading}
        title={isRevealed ? "Hide sensitive value" : "Reveal full value (audited)"}
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border border-gray-200 bg-gray-50 text-gray-600 hover:bg-[#180D45] hover:text-white hover:border-[#180D45] transition-colors cursor-pointer disabled:opacity-50"
      >
        {isLoading ? (
          <Loader2 className="w-2.5 h-2.5 animate-spin" />
        ) : isRevealed ? (
          <EyeOff className="w-2.5 h-2.5" />
        ) : (
          <Eye className="w-2.5 h-2.5" />
        )}
        <span>{isRevealed ? "Hide" : "Show"}</span>
      </button>
    </span>
  );
}
