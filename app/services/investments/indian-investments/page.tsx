import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Metadata } from "next";
import { TrendingUp, ArrowRight } from "lucide-react";
import { ServiceHero } from "@/components/services/ServiceHero";
import { ServiceFaq } from "@/components/services/ServiceFaq";
import { ServiceCta } from "@/components/services/ServiceCta";
import { constructMetadata } from "@/lib/seo";
import { JsonLd, getBreadcrumbSchema, getServiceSchema } from "@/components/seo/json-ld";

export const metadata: Metadata = constructMetadata({
  path: "/services/investments/indian-investments/",
  title: "Explore India's Investment Landscape | Wealthy Step",
  description:
    "Discover mutual funds, SIP, and Specialized Investment Funds (SIF) across India's domestic financial markets with Wealthy Step, AMFI Registered Distributor.",
  keywords: [
    "Indian Investments",
    "Mutual Funds India",
    "Specialized Investment Funds SIF",
    "SIP Investment India",
    "AMFI Mutual Fund Distributor",
    "Wealthy Step Indian Markets",
  ],
});

const faqs = [
  {
    question: "What investment categories are available in the Indian financial market?",
    answer: "India's capital markets offer various regulated investment avenues including Mutual Funds (Equity, Debt, Hybrid, ELSS), Systematic Investments (SIP), Specialized Investment Funds (SIF), and government securities."
  },
  {
    question: "How do Mutual Funds and SIF differ?",
    answer: "Traditional mutual funds offer standardized retail portfolio schemes across equity, debt, and hybrid assets. Specialized Investment Funds (SIF) represent a distinct SEBI-regulated category designed for strategy-specific portfolio mandates."
  },
  {
    question: "How can I start investing in Indian mutual funds?",
    answer: "Investing begins with completing a one-time KYC (Know Your Customer) compliance process, selecting suitable schemes based on your horizon and risk profile, and deciding between lump-sum or systematic monthly investment (SIP)."
  },
  {
    question: "What is Wealthy Step's role in Indian investments?",
    answer: "Wealthy Step is an AMFI-registered Mutual Fund Distributor (ARN-322891). We provide factual information on mutual fund schemes and assist investors in executing transactions through sanctioned registrar and transfer agent (RTA) platforms."
  }
];

export default function IndianInvestmentsPage() {
  return (
    <>
      <JsonLd
        data={[
          getServiceSchema({
            name: "Indian Investments — Mutual Funds & SIF",
            description:
              "Discover mutual funds, SIP, and Specialized Investment Funds (SIF) across India's domestic financial markets with Wealthy Step, AMFI Registered Mutual Fund Distributor.",
            path: "/services/investments/indian-investments/",
            serviceType: "Mutual Fund & SIF Distribution",
          }),
          getBreadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Indian Investments", path: "/services/investments/indian-investments/" },
          ]),
        ]}
      />
      {/* ── Core Pathways (Mutual Funds & SIF) on Top ── */}
      <section className="pt-8 pb-12 md:pt-10 md:pb-16 bg-white">
        <div className="container mx-auto max-w-[1240px] px-4 sm:px-6">
          
          <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-8">
            <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider block mb-1">
              Core Offering
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-navy font-heading mb-2">
              Choose Your Investment Pathway
            </h2>
            <p className="text-text-body text-xs sm:text-sm">
              Explore our two dedicated Indian investment categories with independent service portals.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            
            {/* Card 1: Mutual Funds */}
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-emerald-100 shadow-md hover:shadow-xl transition-all flex flex-col justify-between group">
              <div>
                <div className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden mb-5 border border-emerald-100 shadow-xs">
                  <Image
                    src="/images/services/mutual-funds-growth.jpg"
                    alt="Mutual Funds SIP Growth and Compounding"
                    fill
                    sizes="(max-width: 768px) 100vw, 420px"
                    className="object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-emerald-600/90 text-white text-[10px] font-bold backdrop-blur-xs shadow-xs">
                    Category 01 · SIP &amp; Lumpsum
                  </div>
                </div>

                <h3 className="text-xl sm:text-2xl font-black text-navy font-heading mb-2">
                  Mutual Funds
                </h3>
                <p className="text-xs sm:text-sm text-text-body leading-relaxed mb-5">
                  Explore mutual fund schemes across Equity, Debt, Hybrid, and Tax-Saving (ELSS) categories. Start disciplined Systematic Investments (SIP) or make lump-sum investments.
                </p>

                <div className="flex flex-wrap gap-1.5 mb-6">
                  {["SIP", "Equity Funds", "Debt Funds", "Hybrid Schemes"].map((tag) => (
                    <span key={tag} className="text-[10px] font-semibold text-gray-700 bg-gray-100 px-2 py-1 rounded">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <Link
                href="/services/investments/mutual-funds/"
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-full bg-navy text-white text-xs font-bold hover:bg-[#240C7A] transition-all shadow-xs"
              >
                <span>Explore Mutual Funds Page</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Card 2: Specialized Investment Funds (SIF) */}
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-purple-100 shadow-md hover:shadow-xl transition-all flex flex-col justify-between group">
              <div>
                <div className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden mb-5 border border-purple-100 shadow-xs">
                  <Image
                    src="/images/services/sif-growth-portfolio.jpg"
                    alt="Specialized Investment Funds (SIF) Growth Framework"
                    fill
                    sizes="(max-width: 768px) 100vw, 420px"
                    className="object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-purple-600/90 text-white text-[10px] font-bold backdrop-blur-xs shadow-xs">
                    Category 02 · SEBI Framework
                  </div>
                </div>

                <h3 className="text-xl sm:text-2xl font-black text-navy font-heading mb-2">
                  Specialized Investment Funds (SIF)
                </h3>
                <p className="text-xs sm:text-sm text-text-body leading-relaxed mb-5">
                  Discover Specialized Investment Funds, a distinct investment category within SEBI&apos;s mutual fund framework designed for specific investment mandates and strategies.
                </p>

                <div className="flex flex-wrap gap-1.5 mb-6">
                  {["SEBI Framework", "Strategy-Specific", "Mandate Info"].map((tag) => (
                    <span key={tag} className="text-[10px] font-semibold text-purple-700 bg-purple-50 px-2 py-1 rounded">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <Link
                href="/services/investments/sif/"
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-full bg-navy text-white text-xs font-bold hover:bg-[#240C7A] transition-all shadow-xs"
              >
                <span>Explore SIF Page</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

          </div>

        </div>
      </section>

      <ServiceHero
        badge="Indian Investments"
        badgeIcon={TrendingUp}
        visualBadge="Domestic Capital Markets"
        visualSecondaryBadge="AMFI / SEBI Aligned"
        title="Explore India's"
        highlightedTitle="Investment Landscape"
        description="Discover investment products and opportunities available across India's growing financial markets through regulated distribution channels."
        themeColor="emerald"
        breadcrumbs={[
          { label: "Investments", href: "/services/investments/indian-investments/" },
          { label: "Indian Investments", href: "/services/investments/indian-investments/" },
        ]}
        primaryCtaText="Explore Products"
        heroImage="/images/services/indian-investments-map.jpg"
        heroImageAlt="Indian Investment Growth, Mutual Funds and Rupee Capital Markets"
      />

      {/* Statutory Disclaimer */}
      <section className="py-4 sm:py-5 bg-white border-b border-gray-100 text-center">
        <p className="text-xs text-gray-500 max-w-3xl mx-auto px-4">
          <strong className="text-navy">Statutory Warning:</strong> Mutual Fund investments are subject to market risks, read all scheme related documents carefully.
        </p>
      </section>

      {/* FAQs */}
      <ServiceFaq faqs={faqs} />

      {/* CTA */}
      <ServiceCta
        title="Ready to Start Your Investment Journey?"
        description="Connect with Wealthy Step to explore suitable mutual fund schemes aligned with your financial goals."
        primaryText="Contact an Associate"
      />
    </>
  );
}

