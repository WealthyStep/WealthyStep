import React from "react";
import { Metadata } from "next";
import { Building2, FileCheck2, ShieldCheck, HardHat, CheckCircle2 } from "lucide-react";
import { ServiceHero } from "@/components/services/ServiceHero";
import { ServiceFaq } from "@/components/services/ServiceFaq";
import { ServiceCta } from "@/components/services/ServiceCta";
import { constructMetadata } from "@/lib/seo";
import { JsonLd, getBreadcrumbSchema, getServiceSchema } from "@/components/seo/json-ld";

export const metadata: Metadata = constructMetadata({
  path: "/services/insurance/commercial-insurance/",
  title: "Commercial Insurance & Guarantee Solutions (EMD, PG, WC) | Wealthy Step",
  description:
    "Explore EMD Guarantees, Performance Guarantees (PG), and Workers' Compensation (WC) insurance solutions for businesses and contractors with Wealthy Step.",
  keywords: [
    "Commercial Insurance Hyderabad",
    "EMD Guarantee India",
    "Performance Guarantee PG Insurance",
    "Workers Compensation WC Policy",
    "Surety Guarantees for Contractors",
    "Wealthy Step Commercial Insurance",
  ],
});

const faqs = [
  {
    question: "How do Surety Guarantees (EMD & PG) help contractors?",
    answer:
      "Insurance surety guarantees fulfill government and corporate tender obligations without tying up your bank collateral or working capital in cash deposits."
  },
  {
    question: "What does Workers' Compensation (WC) Insurance cover?",
    answer:
      "WC insurance covers an employer's statutory liability under the Employee's Compensation Act, 1923, for workplace injury, occupational disease, or fatal accidents."
  },
  {
    question: "How is an Insurance Surety Bond different from a Bank Guarantee?",
    answer:
      "A Bank Guarantee is issued by a bank and typically requires margin money or collateral credit limits. An Insurance Surety Bond (such as EMD or Performance Surety) is underwritten by an IRDAI-registered general insurer based on financial evaluation, without being a bank credit facility; acceptance depends on the tender authority and insurer underwriting."
  },
  {
    question: "Who underwrites commercial guarantees and policies?",
    answer:
      "All surety guarantees and commercial liability policies are underwritten by IRDAI-registered general insurance companies following financial evaluation."
  }
];

export default function CommercialInsurancePage() {
  return (
    <>
      <JsonLd
        data={[
          getServiceSchema({
            name: "Commercial Insurance & Surety Guarantees (EMD, PG, WC)",
            description:
              "EMD Surety Guarantees, Performance Guarantees (PG), and Workers' Compensation (WC) insurance solutions for contractors and businesses.",
            path: "/services/insurance/commercial-insurance/",
            serviceType: "Commercial Insurance & Surety Bonds",
          }),
          getBreadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Commercial Insurance", path: "/services/insurance/commercial-insurance/" },
          ]),
        ]}
      />
      <ServiceHero
        badge="Commercial &amp; Contractual Solutions"
        badgeIcon={Building2}
        visualBadge="Tender &amp; Workplace Security"
        visualSecondaryBadge="Guarantees &amp; Liability"
        title="Commercial Insurance &amp;"
        highlightedTitle="Guarantee Solutions"
        description="Institutional surety guarantees and statutory liability protection structured for contractors, infrastructure projects, and enterprises."
        themeColor="slate"
        breadcrumbs={[
          { label: "Insurance", href: "/services/insurance/commercial-insurance/" },
          { label: "Commercial Insurance", href: "/services/insurance/commercial-insurance/" },
        ]}
        primaryCtaText="Inquire About Commercial Guarantees"
        heroImage="/images/services/commercial-insurance-guarantee.jpg"
        heroImageAlt="Commercial Insurance, Tender EMD and Performance Guarantees"
      />

      {/* ── Three Essential Commercial Solutions ── */}
      <section className="py-12 md:py-16 bg-white">
        <div className="container mx-auto max-w-[1240px] px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-2">
              Institutional Solutions
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-navy font-heading mb-2">
              Three Essential Commercial Solutions
            </h2>
            <p className="text-text-body text-xs sm:text-sm">
              Dedicated guarantee and statutory liability instruments structured for commercial operations.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* EMD Guarantees */}
            <div className="bg-[#F8FAFC] rounded-2xl p-6 sm:p-7 border border-gray-200/80 hover:border-slate-400 hover:shadow-md transition-all">
              <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mb-5 border border-slate-200">
                <FileCheck2 className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-navy font-heading mb-2">
                EMD Guarantees
              </h3>
              <p className="text-xs sm:text-sm text-text-body leading-relaxed mb-5">
                Bid security assurance for government, PSU, and corporate tenders without locking up working capital.
              </p>
              <ul className="text-xs text-gray-600 space-y-2 pt-4 border-t border-gray-200/70">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-slate-700 shrink-0" />
                  <span>Preserves liquid bank credit lines</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-slate-700 shrink-0" />
                  <span>Fast-track tender submission</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-slate-700 shrink-0" />
                  <span>Recognized by tender authorities</span>
                </li>
              </ul>
            </div>

            {/* Performance Guarantees */}
            <div className="bg-[#F8FAFC] rounded-2xl p-6 sm:p-7 border border-gray-200/80 hover:border-blue-400 hover:shadow-md transition-all">
              <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mb-5 border border-blue-100">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-navy font-heading mb-2">
                Performance Guarantees (PG)
              </h3>
              <p className="text-xs sm:text-sm text-text-body leading-relaxed mb-5">
                Contractual assurance guaranteeing project execution, quality standards, and timeline delivery.
              </p>
              <ul className="text-xs text-gray-600 space-y-2 pt-4 border-t border-gray-200/70">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>Defect liability &amp; delivery assurance</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>Zero traditional deposit collateral</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>Scalable for multi-year contracts</span>
                </li>
              </ul>
            </div>

            {/* Workers' Compensation */}
            <div className="bg-[#F8FAFC] rounded-2xl p-6 sm:p-7 border border-gray-200/80 hover:border-amber-400 hover:shadow-md transition-all">
              <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mb-5 border border-amber-100">
                <HardHat className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-navy font-heading mb-2">
                Workers&apos; Compensation (WC)
              </h3>
              <p className="text-xs sm:text-sm text-text-body leading-relaxed mb-5">
                Statutory employer liability shield covering workplace injuries and accidental hazards on-site.
              </p>
              <ul className="text-xs text-gray-600 space-y-2 pt-4 border-t border-gray-200/70">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Compliant with Compensation Act, 1923</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Covers medical &amp; legal defense costs</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Protects permanent &amp; contract staff</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* FAQs */}
      <ServiceFaq faqs={faqs} />

      {/* CTA */}
      <ServiceCta
        title="Need Commercial Guarantees or WC Cover?"
        description="Connect with Wealthy Step to evaluate surety guarantees and workplace liability policies for your business."
        primaryText="Inquire Now"
      />
    </>
  );
}
