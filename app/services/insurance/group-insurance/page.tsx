import React from "react";
import { Metadata } from "next";
import { Users, ShieldCheck, HeartPulse, ActivitySquare, CheckCircle2 } from "lucide-react";
import { ServiceHero } from "@/components/services/ServiceHero";
import { ServiceFaq } from "@/components/services/ServiceFaq";
import { ServiceCta } from "@/components/services/ServiceCta";
import { constructMetadata } from "@/lib/seo";
import { JsonLd, getBreadcrumbSchema, getServiceSchema } from "@/components/seo/json-ld";

export const metadata: Metadata = constructMetadata({
  path: "/services/insurance/group-insurance/",
  title: "Group Insurance Solutions for Organisations | Wealthy Step",
  description:
    "Explore Group Health Insurance, Group Term Life, and Group Personal Accident policies for corporate employees and organisations with Wealthy Step.",
  keywords: [
    "Group Health Insurance",
    "Group Term Life Insurance",
    "Corporate Employee Insurance",
    "Group Personal Accident",
    "Employee Benefits Hyderabad",
    "Wealthy Step Group Insurance",
  ],
});

const faqs = [
  {
    question: "What are the primary group insurance policies for businesses?",
    answer:
      "The three core corporate policies are Group Health Insurance (GHI) for medical hospitalization, Group Term Life (GTL) for employee life protection, and Group Personal Accident (GPA) for disability and accidental risks."
  },
  {
    question: "Can pre-existing conditions be covered under Group Health Insurance?",
    answer:
      "Yes, corporate group health policies often include Day-1 pre-existing disease waivers and zero waiting periods, depending on the group size and insurer underwriting terms."
  },
  {
    question: "Who underwrites group insurance policies?",
    answer:
      "All policies are underwritten by IRDAI-registered life and general insurance companies. Wealthy Step coordinates plan structuring, comparative quotes, and policy servicing."
  }
];

export default function GroupInsurancePage() {
  return (
    <>
      <JsonLd
        data={[
          getServiceSchema({
            name: "Group & Corporate Employee Insurance",
            description:
              "Group Health Insurance (GHI), Group Term Life (GTL), and Group Personal Accident (GPA) coverage for corporate employees and organisations in Hyderabad and across India.",
            path: "/services/insurance/group-insurance/",
            serviceType: "Corporate Group Insurance",
          }),
          getBreadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Group Insurance", path: "/services/insurance/group-insurance/" },
          ]),
        ]}
      />
      <ServiceHero
        badge="Corporate &amp; Enterprise Solutions"
        badgeIcon={Users}
        visualBadge="Employee Protection"
        visualSecondaryBadge="Group Health &amp; Term"
        title="Group Insurance Solutions"
        highlightedTitle="for Organisations"
        description="Protect your workforce and boost retention with tailored group health, term life, and personal accident plans."
        themeColor="purple"
        breadcrumbs={[
          { label: "Insurance", href: "/services/insurance/group-insurance/" },
          { label: "Group Insurance", href: "/services/insurance/group-insurance/" },
        ]}
        primaryCtaText="Request Corporate Proposal"
        heroImage="/images/services/group-corporate-insurance.jpg"
        heroImageAlt="Corporate Employee Wellness and Group Insurance Solutions"
      />

      {/* ── Three Core Group Covers ── */}
      <section className="py-12 md:py-16 bg-white">
        <div className="container mx-auto max-w-[1240px] px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold text-purple-700 uppercase tracking-wider block mb-2">
              Workforce Protection
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-navy font-heading mb-2">
              Three Essential Group Covers
            </h2>
            <p className="text-text-body text-xs sm:text-sm">
              Streamlined employee benefits spanning health, life, and accidental contingencies.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Group Health */}
            <div className="bg-[#F8FAFC] rounded-2xl p-6 sm:p-7 border border-gray-200/80 hover:border-purple-300 hover:shadow-md transition-all">
              <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-5 border border-purple-100">
                <HeartPulse className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-navy font-heading mb-2">
                Group Health Insurance (GHI)
              </h3>
              <p className="text-xs sm:text-sm text-text-body leading-relaxed mb-5">
                Cashless hospitalization coverage for employees, spouses, children, and dependent parents.
              </p>
              <ul className="text-xs text-gray-600 space-y-2 pt-4 border-t border-gray-200/70">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                  <span>Day-1 pre-existing disease waivers</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                  <span>Maternity &amp; newborn baby cover</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                  <span>Pan-India cashless hospital network</span>
                </li>
              </ul>
            </div>

            {/* Group Term Life */}
            <div className="bg-[#F8FAFC] rounded-2xl p-6 sm:p-7 border border-gray-200/80 hover:border-purple-300 hover:shadow-md transition-all">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-5 border border-emerald-100">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-navy font-heading mb-2">
                Group Term Life (GTL)
              </h3>
              <p className="text-xs sm:text-sm text-text-body leading-relaxed mb-5">
                Pure term life cover providing financial security to an employee&apos;s family and nominees.
              </p>
              <ul className="text-xs text-gray-600 space-y-2 pt-4 border-t border-gray-200/70">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Graded coverage by designation</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>High non-medical limits (NML)</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>24/7 worldwide protection</span>
                </li>
              </ul>
            </div>

            {/* Group Personal Accident */}
            <div className="bg-[#F8FAFC] rounded-2xl p-6 sm:p-7 border border-gray-200/80 hover:border-purple-300 hover:shadow-md transition-all">
              <div className="w-11 h-11 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center mb-5 border border-sky-100">
                <ActivitySquare className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-navy font-heading mb-2">
                Group Personal Accident (GPA)
              </h3>
              <p className="text-xs sm:text-sm text-text-body leading-relaxed mb-5">
                Covers accidental disability, temporary loss of income, and emergency medical expenses.
              </p>
              <ul className="text-xs text-gray-600 space-y-2 pt-4 border-t border-gray-200/70">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span>Permanent &amp; partial disability cover</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span>Weekly temporary disability benefit</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span>On-duty and off-duty protection</span>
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
        title="Looking to Structure Employee Group Insurance?"
        description="Request customized comparative quotes for your organization's group health, term life, or accident policies."
        primaryText="Request Corporate Proposal"
      />
    </>
  );
}
