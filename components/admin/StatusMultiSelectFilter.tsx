"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Check, Filter } from "lucide-react";

interface StatusMultiSelectFilterProps {
  options: readonly string[];
  selected: string[];
  onChange: (next: string[]) => void;
  className?: string;
}

export function StatusMultiSelectFilter({
  options,
  selected,
  onChange,
  className = "",
}: StatusMultiSelectFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const toggleOption = (status: string) => {
    if (selected.includes(status)) {
      onChange(selected.filter((s) => s !== status));
    } else {
      onChange([...selected, status]);
    }
  };

  const isActive = selected.length > 0;
  const buttonLabel =
    selected.length === 0
      ? "Status: ALL"
      : selected.length === 1
      ? `Status: ${selected[0]}`
      : `Status: ${selected.length} selected`;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`h-10 px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-between gap-2 min-w-[165px] cursor-pointer transition-colors ${
          isActive
            ? "border-[#84BD3C] bg-[#F3F7EB] text-[#180D45]"
            : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
        }`}
      >
        <span className="inline-flex items-center gap-1.5 truncate">
          <Filter className="w-3.5 h-3.5 text-gray-400 shrink-0" />
          <span className="truncate">{buttonLabel}</span>
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-gray-400 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-1.5 w-60 bg-white rounded-2xl border border-gray-200 shadow-xl z-40 p-2 space-y-1.5">
          <div className="flex items-center justify-between px-2 py-1 border-b border-gray-100 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => onChange([...options])}
              className="text-[#3C6415] hover:underline cursor-pointer"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-gray-500 hover:text-rose-600 hover:underline cursor-pointer"
            >
              Clear
            </button>
          </div>

          <div className="max-h-60 overflow-y-auto space-y-0.5">
            {options.map((opt) => {
              const checked = selected.includes(opt);
              return (
                <label
                  key={opt}
                  className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                    checked ? "bg-[#F3F7EB] text-[#180D45] font-bold" : "text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleOption(opt)}
                    className="sr-only"
                  />
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                      checked
                        ? "bg-[#180D45] border-[#180D45] text-white"
                        : "bg-white border-gray-300"
                    }`}
                  >
                    {checked && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                  <span className="truncate">{opt}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
