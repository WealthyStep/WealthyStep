import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Metadata } from "next";
import {
  Globe,
  Building2,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Landmark,
  DollarSign,
  ChevronRight,
  Calendar,
  Layers,
  Scale,
} from "lucide-react";
import { ServiceFaq } from "@/components/services/ServiceFaq";
import { ServiceCta } from "@/components/services/ServiceCta";
import { constructMetadata } from "@/lib/seo";
import { JsonLd, getBreadcrumbSchema, getServiceSchema } from "@/components/seo/json-ld";

export const metadata: Metadata = constructMetadata({
  path: "/services/investments/global-investments/",
  title: "Global Investments & GIFT City IFSC | Wealthy Step",
  description:
    "Explore global investment opportunities, foreign currency products, and GIFT City International Financial Services Centre (GIFT IFSC) through regulated channels with Wealthy Step.",
  keywords: [
    "Global Investments",
    "GIFT City IFSC",
    "GIFT City Gandhinagar",
    "International Financial Markets",
    "Overseas Investment Channels",
    "USD Investments India",
    "IFSCA Regulations",
    "Wealthy Step Global",
  ],
});

const faqs = [
  {
    question: "What are global investments?",
    answer:
      "Global investments refer to allocating capital into financial markets, securities, or funds situated outside of India, or within India's International Financial Services Centre (GIFT IFSC), allowing portfolio diversification across currencies, global economies, and international asset classes."
  },
  {
    question: "What is GIFT City & GIFT IFSC?",
    answer:
      "Gujarat International Finance Tec-City (GIFT City) in Gandhinagar, Gujarat houses India's first operational International Financial Services Centre (GIFT IFSC). It operates as a specially demarcated offshore financial jurisdiction under the unified regulatory oversight of the IFSCA, offering foreign currency products without requiring overseas entity setup."
  },
  {
    question: "What products are available through GIFT IFSC?",
    answer:
      "Verified products include international mutual funds, global alternative investment funds (AIFs), foreign currency fixed deposits and accounts, overseas equities via international stock exchanges (India INX, NSE IX), and structured offshore debt instruments."
  },
  {
    question: "Can resident Indian individuals invest in international markets?",
    answer:
      "Yes, resident Indian individuals can invest in permitted overseas avenues and GIFT IFSC subject to the Reserve Bank of India's Liberalised Remittance Scheme (LRS) regulations and annual limits (currently up to USD 250,000 per financial year per individual)."
  },
  {
    question: "What are the eligibility requirements for investing through GIFT IFSC?",
    answer:
      "Indian resident individuals can invest through GIFT IFSC under the RBI LRS route within annual limits. Non-Resident Indians (NRIs) and foreign investors can invest freely convertible foreign currencies without standard Indian domestic tax implications."
  },
  {
    question: "Does Wealthy Step operate an IFSC entity?",
    answer:
      "No. Wealthy Step is an AMFI-registered Mutual Fund Distributor based in Hyderabad, India. Wealthy Step provides factual information, plan comparisons, and distribution coordination through sanctioned channels. Wealthy Step does not operate directly as an IFSC entity."
  }
];

export default function GlobalInvestmentsPage() {
  return (
    <>
      <JsonLd
        data={[
          getServiceSchema({
            name: "Global Investments & GIFT City IFSC",
            description:
              "Explore global investment opportunities, foreign currency products, and GIFT City International Financial Services Centre (GIFT IFSC) through regulated channels with Wealthy Step.",
            path: "/services/investments/global-investments/",
            serviceType: "Global Investment & GIFT City IFSC Distribution Coordination",
          }),
          getBreadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Global Investments", path: "/services/investments/global-investments/" },
          ]),
        ]}
      />
      {/* ── Top Crown Hero: Premium Dark Blue GIFT City & Global Investments Card ── */}
      <section className="relative pt-6 pb-10 sm:pt-8 sm:pb-14 bg-gradient-to-b from-[#0B0626] via-[#120B38] to-white overflow-hidden">
        {/* Ambient atmospheric glows */}
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-sky-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-16 right-10 w-96 h-96 bg-purple-600/15 rounded-full blur-3xl pointer-events-none" />

        <div className="container mx-auto max-w-[1240px] px-4 sm:px-6 relative z-10">
          {/* Breadcrumbs */}
          <nav aria-label="Breadcrumbs" className="mb-5 flex items-center space-x-2 text-xs font-semibold text-sky-200/80">
            <Link href="/" className="hover:text-white transition-colors">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 opacity-60" />
            <Link href="/services/investments/indian-investments/" className="hover:text-white transition-colors">
              Investments
            </Link>
            <ChevronRight className="w-3.5 h-3.5 opacity-60" />
            <span className="text-white">Global Investments &amp; GIFT City IFSC</span>
          </nav>

          {/* Master Blue Hero Card */}
          <div className="bg-gradient-to-br from-[#180D45] via-[#1E1156] to-[#0369A1] rounded-3xl p-6 sm:p-10 lg:p-12 text-white relative overflow-hidden border border-white/20 shadow-[0_25px_60px_-15px_rgba(24,13,69,0.55)] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            
            {/* Left Content Column (7 cols) */}
            <div className="relative z-10 lg:col-span-7">
              {/* Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-500/20 text-sky-200 border border-sky-400/30 text-xs font-bold tracking-wide uppercase mb-4 backdrop-blur-xs">
                <Building2 className="w-3.5 h-3.5 text-sky-300" />
                <span>GIFT IFSC · Unified International Financial Hub</span>
              </div>

              {/* Title */}
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black font-heading leading-[1.15] tracking-tight mb-4 text-white">
                Explore Global Investment Opportunities{" "}
                <span className="block text-transparent bg-clip-text bg-gradient-to-r from-sky-300 via-sky-200 to-emerald-300 mt-1">
                  Through GIFT City IFSC
                </span>
              </h1>

              {/* Description */}
              <p className="text-xs sm:text-sm lg:text-base text-gray-200 leading-relaxed mb-6 max-w-2xl">
                Access world-class foreign currency products, international mutual funds, and overseas capital markets under the unified regulatory framework of the IFSCA and RBI&apos;s Liberalised Remittance Scheme (LRS).
              </p>

              {/* CTA Buttons */}
              <div className="flex flex-wrap items-center gap-3 mb-7">
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white text-[#180D45] text-xs sm:text-sm font-bold shadow-lg hover:bg-gray-100 hover:shadow-xl transition-all"
                >
                  <span>Inquire About Global &amp; GIFT City</span>
                  <ArrowRight className="w-4 h-4 text-[#180D45]" />
                </Link>

                <a
                  href="https://calendly.com/wealthystep-info/30min"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-bold border border-white/20 backdrop-blur-xs transition-all"
                >
                  <Calendar className="w-4 h-4 text-sky-300" />
                  <span>Book a Discovery Call</span>
                </a>
              </div>

              {/* Trust Indicators */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-sky-200/90 font-medium pt-4 border-t border-white/15">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  IFSCA Single-Window Oversight
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  RBI LRS Route (Up to $250k/FY)
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  AMFI-Registered MFD Desk
                </span>
              </div>
            </div>

            {/* Right Column (5 cols): High-Resolution Skyline Visual */}
            <div className="relative z-10 lg:col-span-5 flex justify-center lg:justify-end">
              <div className="relative aspect-[16/10] w-full max-w-[460px] rounded-3xl overflow-hidden border-2 border-white/25 shadow-2xl group">
                <Image
                  src="/images/services/gift-city-skyline.jpg"
                  alt="GIFT City IFSC International Financial Centre Skyline in Gandhinagar"
                  fill
                  sizes="(max-width: 1024px) 100vw, 460px"
                  className="object-cover group-hover:scale-105 transition-transform duration-700"
                  priority
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#180D45]/70 via-[#180D45]/10 to-transparent pointer-events-none" />

                {/* Glassmorphism Badge */}
                <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between pointer-events-none">
                  <span className="text-xs font-bold tracking-wide text-white bg-black/40 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/20">
                    Gandhinagar, Gujarat · IFSC Jurisdiction
                  </span>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-white/25 backdrop-blur-md text-white border border-white/30">
                    Multi-Currency Hub
                  </span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ── Section 1: What is GIFT City & GIFT IFSC? ── */}
      <section className="py-8 md:py-12 bg-white">
        <div className="container mx-auto max-w-[1240px] px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            <div className="lg:col-span-7">
              <span className="text-xs font-bold text-sky-700 uppercase tracking-wider block mb-2">
                Offshore Financial Ecosystem in India
              </span>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-navy font-heading leading-tight mb-4">
                India&apos;s Flagship International Financial Services Centre
              </h2>
              <p className="text-sm sm:text-base text-text-body leading-relaxed mb-4">
                GIFT City is conceptualized as a benchmark global financial and IT services hub. Within GIFT City, the International Financial Services Centre (GIFT IFSC) provides a regulatory, financial, and tax architecture equivalent to leading international centers like Singapore, London, and Dubai.
              </p>
              <p className="text-sm sm:text-base text-text-body leading-relaxed mb-6">
                Regulated by the International Financial Services Centres Authority (IFSCA), it acts as a single-window unified regulator replacing multi-regulator regimes, making global capital allocation seamless for Indian and NRI investors.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold text-navy">
                <div className="flex items-center gap-2 p-3 rounded-xl bg-sky-50 border border-sky-100">
                  <Landmark className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>IFSCA Unified Single Regulator</span>
                </div>
                <div className="flex items-center gap-2 p-3 rounded-xl bg-sky-50 border border-sky-100">
                  <Globe className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>USD / Multi-Currency Accounts</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex justify-center">
              {/* GIFT IFSC Architecture Matrix */}
              <div className="relative w-full max-w-[420px] rounded-3xl bg-gradient-to-br from-[#0B1528] via-[#111F3C] to-[#0D182E] p-6 sm:p-7 text-white border border-sky-800/60 shadow-xl overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-sky-500/10 rounded-full blur-2xl pointer-events-none" />
                
                <div className="flex items-center justify-between pb-4 mb-5 border-b border-white/10">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
                      <Landmark className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white font-heading">GIFT IFSC Hub</h4>
                      <p className="text-[11px] text-sky-200/70">Gandhinagar, Gujarat</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30">
                    IFSCA Unified
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-white">Foreign Currency Regimes</p>
                      <p className="text-[10px] text-gray-400">USD, EUR, GBP, SGD settlements</p>
                    </div>
                    <span className="text-xs font-black text-sky-300">Zero INR Risk</span>
                  </div>

                  <div className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-white">Global Exchange Access</p>
                      <p className="text-[10px] text-gray-400">India INX &amp; NSE IX trading portals</p>
                    </div>
                    <span className="text-xs font-black text-emerald-300">22hr Trading</span>
                  </div>

                  <div className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-white">Tax Competitive Architecture</p>
                      <p className="text-[10px] text-gray-400">Competitive rates for offshore capital</p>
                    </div>
                    <span className="text-xs font-black text-purple-300">Exemptions</span>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between text-[11px] text-gray-400">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
                    Statutory LRS Compliance
                  </span>
                  <span className="text-sky-300 font-bold">100% Regulated</span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ── Section 2: Key Overseas Investment Routes ── */}
      <section className="py-8 md:py-12 bg-gray-50/70 border-t border-b border-gray-100">
        <div className="container mx-auto max-w-[1240px] px-4 sm:px-6">
          
          <div className="max-w-2xl mb-8">
            <span className="text-xs font-bold text-sky-700 uppercase tracking-wider block mb-2">
              Available Investment Channels
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-navy font-heading leading-tight mb-3">
              Three Distinct Routes to Access Global Opportunities
            </h2>
            <p className="text-sm text-text-body leading-relaxed">
              Depending on residency, currency preferences, and regulatory thresholds, investors can participate through three established avenues.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            
            {/* Route 1 */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/90 shadow-2xs hover:shadow-md transition-all">
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center mb-3.5 border border-sky-100">
                <Globe className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-navy font-heading mb-1.5">
                Domestic Feeder Funds
              </h3>
              <p className="text-xs text-text-body leading-relaxed mb-3.5">
                SEBI-registered Indian mutual funds that invest in overseas funds, multinational ETFs, or international indexes denominated in INR.
              </p>
              <span className="text-[10px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded">
                INR Denominated · SEBI Regulated
              </span>
            </div>

            {/* Route 2 */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/90 shadow-2xs hover:shadow-md transition-all">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3.5 border border-emerald-100">
                <DollarSign className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-navy font-heading mb-1.5">
                RBI LRS Route
              </h3>
              <p className="text-xs text-text-body leading-relaxed mb-3.5">
                Direct remittance of funds in foreign currencies (USD) for permitted investments abroad under the annual USD 250,000 threshold.
              </p>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                Foreign Currency · FEMA Compliant
              </span>
            </div>

            {/* Route 3 */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/90 shadow-2xs hover:shadow-md transition-all">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-3.5 border border-purple-100">
                <Building2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-navy font-heading mb-1.5">
                GIFT IFSC Gateway
              </h3>
              <p className="text-xs text-text-body leading-relaxed mb-3.5">
                Access to global funds and instruments structured within India&apos;s offshore financial jurisdiction under IFSCA regulations.
              </p>
              <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
                Offshore Jurisdiction · IFSCA Regulated
              </span>
            </div>

          </div>

        </div>
      </section>

      {/* FAQs */}
      <ServiceFaq faqs={faqs} />

      {/* CTA */}
      <ServiceCta
        title="Ready to Explore Global & GIFT City Investments?"
        description="Connect with Wealthy Step to understand available international channels, LRS limits, and regulatory guidelines."
        primaryText="Enquire Now"
      />
    </>
  );
}
