"use client";

import React from "react";
import Link from "next/link";
import { Globe, TrendingUp, Layers, PieChart, FileCheck2, ArrowRight } from "lucide-react";

interface InvestmentsDropdownProps {
  onItemClick?: () => void;
}

export function InvestmentsDropdown({ onItemClick }: InvestmentsDropdownProps) {
  return (
    <div
      role="menu"
      aria-label="Investments menu"
      className="w-[540px] bg-white rounded-2xl shadow-[0_18px_45px_rgba(24,13,69,0.12)] border border-gray-100/90 overflow-hidden text-left"
    >
      <div className="grid grid-cols-12 p-4 gap-4">
        {/* ── Global Investments ── */}
        <div className="col-span-5 border-r border-gray-100 pr-4 flex flex-col justify-between">
          <div>
            <p className="px-2.5 mb-2 text-[10px] font-black uppercase tracking-widest text-gray-400">
              Global
            </p>
            <Link
              href="/services/investments/global-investments/"
              onClick={onItemClick}
              className="group flex items-start gap-3 p-2.5 rounded-xl hover:bg-sky-50/70 transition-colors"
            >
              <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0 border border-sky-100 group-hover:bg-sky-600 group-hover:text-white transition-colors">
                <Globe className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-navy group-hover:text-sky-700 flex items-center gap-1">
                  <span>Global &amp; GIFT City</span>
                  <ArrowRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                </div>
                <p className="text-[11px] text-gray-500 leading-snug mt-0.5">
                  International markets &amp; IFSCA-regulated funds
                </p>
              </div>
            </Link>
          </div>
        </div>

        {/* ── Indian Investments ── */}
        <div className="col-span-7 space-y-1">
          <p className="px-2.5 mb-2 text-[10px] font-black uppercase tracking-widest text-gray-400">
            Indian Markets
          </p>

          <Link
            href="/services/investments/indian-investments/"
            onClick={onItemClick}
            className="group flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 transition-colors"
          >
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-navy group-hover:text-emerald-700">
                Indian Investments
              </div>
              <p className="text-[11px] text-gray-500 truncate">
                Domestic wealth &amp; market solutions
              </p>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
          </Link>

          <Link
            href="/services/investments/mutual-funds/"
            onClick={onItemClick}
            className="group flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 transition-colors"
          >
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <PieChart className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-navy group-hover:text-emerald-700">
                Mutual Funds
              </div>
              <p className="text-[11px] text-gray-500 truncate">
                SIP, Equity, Debt &amp; Hybrid schemes
              </p>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
          </Link>

          <Link
            href="/services/investments/sif/"
            onClick={onItemClick}
            className="group flex items-center gap-3 p-2 rounded-xl hover:bg-purple-50/70 transition-colors"
          >
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 border border-purple-100 group-hover:bg-purple-600 group-hover:text-white transition-colors">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-navy group-hover:text-purple-700">
                Specialized Funds (SIF)
              </div>
              <p className="text-[11px] text-gray-500 truncate">
                SEBI-regulated strategy portfolios
              </p>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-purple-600 group-hover:translate-x-0.5 transition-all shrink-0" />
          </Link>
        </div>
      </div>

      {/* ── Quick Action Footer ── */}
      <div className="bg-[#F7F9F4] border-t border-gray-100 px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <FileCheck2 className="w-4 h-4 text-[#446A1B] shrink-0" />
          <span className="text-[11px] font-semibold text-navy truncate">
            Mutual Funds Account Opening
          </span>
        </div>
        <Link
          href="/mutual-funds-form"
          onClick={onItemClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#180D45] hover:bg-[#25156B] text-white text-[11px] font-bold transition-colors shrink-0"
        >
          <span>Start Intake</span>
          <ArrowRight className="w-3 h-3 text-[#84BD3C]" />
        </Link>
      </div>
    </div>
  );
}
