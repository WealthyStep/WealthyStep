import React from "react";
import Link from "next/link";
import { Metadata } from "next";
import { HeartPulse, ShieldCheck, Users, ArrowRight, CheckCircle2 } from "lucide-react";
import { ServiceHero } from "@/components/services/ServiceHero";
import { ServiceFaq } from "@/components/services/ServiceFaq";
import { ServiceCta } from "@/components/services/ServiceCta";
import { constructMetadata } from "@/lib/seo";
import { JsonLd, getBreadcrumbSchema, getServiceSchema } from "@/components/seo/json-ld";

export const metadata: Metadata = constructMetadata({
  path: "/services/insurance/retail-insurance/",
  title: "Retail Insurance for Individuals & Families | Wealthy Step",
  description:
    "Explore individual and family floater health insurance, pure term life insurance, and Specialised Health Cover for pre-existing medical conditions with Wealthy Step.",
  keywords: [
    "Retail Health Insurance",
    "Family Floater Health Insurance",
    "Term Life Insurance",
    "Specialised Health Cover",
    "Pre-existing Conditions Insurance",
    "Wealthy Step Retail Insurance",
  ],
});

const faqs = [
  {
    question: "What is the difference between Individual and Family Floater Health Insurance?",
    answer:
      "An Individual Health policy provides a dedicated sum insured for one person. A Family Floater shares a single sum insured among covered family members (self, spouse, children), making it cost-effective for families."
  },
  {
    question: "What is Specialised Health Cover for pre-existing conditions?",
    answer:
      "Specialised Health Cover refers to policies designed for individuals managing conditions such as diabetes, hypertension, asthma, thyroid, or cardiac conditions. Acceptance and waiting periods depend on insurer underwriting."
  },
  {
    question: "Why is pure Term Life Insurance recommended?",
    answer:
      "Term Life Insurance offers the highest life cover for the lowest premium, ensuring your family's income, debts, and long-term goals remain protected in your absence."
  }
];

export default function RetailInsurancePage() {
  return (
    <>
      <JsonLd
        data={[
          getServiceSchema({
            name: "Retail & Specialised Health Insurance",
            description:
              "Individual and family floater health insurance, pure term life insurance, and Specialised Health Cover for pre-existing and chronic medical conditions.",
            path: "/services/insurance/retail-insurance/",
            serviceType: "Retail Health, Life & Specialised Health Insurance",
          }),
          getBreadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Retail Insurance", path: "/services/insurance/retail-insurance/" },
          ]),
        ]}
      />
      <ServiceHero
        badge="Retail Insurance Solutions"
        badgeIcon={HeartPulse}
        visualBadge="Individual &amp; Family Protection"
        visualSecondaryBadge="Health, Term &amp; Life"
        title="Insurance Options for"
        highlightedTitle="Individuals &amp; Families"
        description="Protect your family's health, financial stability, and future with tailored plans from leading IRDAI-registered insurers."
        themeColor="teal"
        breadcrumbs={[
          { label: "Insurance", href: "/services/insurance/retail-insurance/" },
          { label: "Retail Insurance", href: "/services/insurance/retail-insurance/" },
        ]}
        primaryCtaText="Explore Retail Policies"
        heroImage="/images/service-1.png"
        heroImageAlt="Retail Insurance Solutions for Individuals and Families"
      />

      {/* ── Core Retail Policies ── */}
      <section className="py-12 md:py-16 bg-white">
        <div className="container mx-auto max-w-[1240px] px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold text-teal-700 uppercase tracking-wider block mb-2">
              Core Protection
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-navy font-heading mb-2">
              Essential Retail Policies
            </h2>
            <p className="text-text-body text-xs sm:text-sm">
              Foundational health and life protection structured for individuals and households.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Individual Health */}
            <div className="bg-[#F8FAFC] rounded-2xl p-6 sm:p-7 border border-gray-200/80 hover:border-teal-300 hover:shadow-md transition-all">
              <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mb-5 border border-teal-100">
                <HeartPulse className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-navy font-heading mb-2">
                Individual Health Cover
              </h3>
              <p className="text-xs sm:text-sm text-text-body leading-relaxed mb-5">
                Dedicated sum insured for adults or senior citizens covering hospitalization and daycare procedures.
              </p>
              <ul className="text-xs text-gray-600 space-y-2 pt-4 border-t border-gray-200/70">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  <span>Unshared personal sum insured</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  <span>No-claim bonus accumulation</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  <span>Pan-India cashless hospitals</span>
                </li>
              </ul>
            </div>

            {/* Family Floater */}
            <div className="bg-[#F8FAFC] rounded-2xl p-6 sm:p-7 border border-gray-200/80 hover:border-teal-300 hover:shadow-md transition-all">
              <div className="w-11 h-11 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center mb-5 border border-orange-100">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-navy font-heading mb-2">
                Family Floater Health
              </h3>
              <p className="text-xs sm:text-sm text-text-body leading-relaxed mb-5">
                One shared policy protecting self, spouse, and children under a single annual premium.
              </p>
              <ul className="text-xs text-gray-600 space-y-2 pt-4 border-t border-gray-200/70">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                  <span>Single streamlined premium</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                  <span>Automatic sum insured restoration</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                  <span>Maternity &amp; newborn add-ons</span>
                </li>
              </ul>
            </div>

            {/* Term Life */}
            <div className="bg-[#F8FAFC] rounded-2xl p-6 sm:p-7 border border-gray-200/80 hover:border-teal-300 hover:shadow-md transition-all">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-5 border border-emerald-100">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-navy font-heading mb-2">
                Term Life Insurance
              </h3>
              <p className="text-xs sm:text-sm text-text-body leading-relaxed mb-5">
                High-value pure life cover safeguarding your family&apos;s financial future and liabilities.
              </p>
              <ul className="text-xs text-gray-600 space-y-2 pt-4 border-t border-gray-200/70">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>High cover at affordable premiums</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Critical illness &amp; accidental riders</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Flexible payout options</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ── Specialised Health Cover Highlight (Compact & Clean) ── */}
      <section
        id="specialised-health"
        className="py-10 bg-gradient-to-r from-[#ECFDF5] via-[#F0FDF4] to-white border-t border-b border-emerald-100 scroll-mt-24"
      >
        <div className="container mx-auto max-w-[1240px] px-4 sm:px-6">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 bg-white rounded-3xl p-6 sm:p-8 border border-emerald-200/80 shadow-xs">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold mb-3">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Specialised Health Cover</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-navy font-heading mb-2">
                Health Cover for Pre-Existing &amp; Chronic Conditions
              </h3>
              <p className="text-xs sm:text-sm text-text-body leading-relaxed mb-2">
                We help individuals managing Diabetes, Hypertension, Asthma, Thyroid, or Cardiac conditions access tailored plans evaluated transparently by recognized insurers.
              </p>
              <p className="text-[11px] text-gray-500">
                *Subject to insurer medical underwriting, tele-mer, and policy waiting period terms.
              </p>
            </div>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-navy text-white text-xs sm:text-sm font-bold hover:bg-[#240C7A] transition-all shadow-md shrink-0"
            >
              <span>Enquire About Specialised Cover</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* FAQs */}
      <ServiceFaq faqs={faqs} />

      {/* CTA */}
      <ServiceCta
        title="Ready to Protect Your Family?"
        description="Connect with Wealthy Step to compare suitable health and term life policies from top IRDAI insurers."
        primaryText="Speak With Our Team"
      />
    </>
  );
}
