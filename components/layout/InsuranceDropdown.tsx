"use client";

import React from "react";
import Link from "next/link";
import {
  Users,
  HeartPulse,
  Car,
  Building2,
  ArrowRight,
} from "lucide-react";

interface InsuranceDropdownProps {
  onItemClick?: () => void;
}

const INSURANCE_ITEMS = [
  {
    href: "/services/insurance/retail-insurance/",
    title: "Retail Insurance",
    subtitle: "Individual health, family floater & life cover",
    icon: HeartPulse,
    iconBox: "bg-teal-50 text-teal-700 border-teal-100 group-hover:bg-teal-600 group-hover:text-white",
    hoverBg: "hover:bg-teal-50/70",
    hoverText: "group-hover:text-teal-800",
  },
  {
    href: "/services/insurance/group-insurance/",
    title: "Group Insurance",
    subtitle: "Employee health, term life & accident cover",
    icon: Users,
    iconBox: "bg-purple-50 text-purple-600 border-purple-100 group-hover:bg-purple-600 group-hover:text-white",
    hoverBg: "hover:bg-purple-50/70",
    hoverText: "group-hover:text-purple-700",
  },
  {
    href: "/services/insurance/general-insurance/",
    title: "General Insurance",
    subtitle: "Car, two-wheeler & domestic/global travel",
    icon: Car,
    iconBox: "bg-amber-50 text-amber-600 border-amber-100 group-hover:bg-amber-500 group-hover:text-white",
    hoverBg: "hover:bg-amber-50/70",
    hoverText: "group-hover:text-amber-700",
  },
  {
    href: "/services/insurance/commercial-insurance/",
    title: "Commercial Insurance",
    subtitle: "EMD, performance guarantees & WC policies",
    icon: Building2,
    iconBox: "bg-slate-100 text-slate-700 border-slate-200 group-hover:bg-slate-700 group-hover:text-white",
    hoverBg: "hover:bg-slate-100/70",
    hoverText: "group-hover:text-slate-900",
  },
];

export function InsuranceDropdown({ onItemClick }: InsuranceDropdownProps) {
  return (
    <div
      role="menu"
      aria-label="Insurance menu"
      className="w-[580px] bg-white rounded-2xl shadow-[0_18px_45px_rgba(24,13,69,0.12)] border border-gray-100/90 overflow-hidden text-left"
    >
      <div className="p-4">
        <p className="px-2.5 mb-2 text-[10px] font-black uppercase tracking-widest text-gray-400">
          Protection Categories
        </p>

        <div className="grid grid-cols-2 gap-2">
          {INSURANCE_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onItemClick}
                className={`group flex items-start gap-3 p-2.5 rounded-xl ${item.hoverBg} transition-colors`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${item.iconBox}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className={`text-xs font-bold text-navy flex items-center gap-1 ${item.hoverText}`}>
                    <span>{item.title}</span>
                    <ArrowRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                  </div>
                  <p className="text-[11px] text-gray-500 leading-snug mt-0.5">
                    {item.subtitle}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
