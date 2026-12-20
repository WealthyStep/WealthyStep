import React from "react";
import Link from "next/link";
import { Metadata } from "next";
import { Car, Plane, Navigation, Luggage, CheckCircle2 } from "lucide-react";
import { ServiceHero } from "@/components/services/ServiceHero";
import { ServiceFaq } from "@/components/services/ServiceFaq";
import { ServiceCta } from "@/components/services/ServiceCta";
import { constructMetadata } from "@/lib/seo";
import { JsonLd, getBreadcrumbSchema, getServiceSchema } from "@/components/seo/json-ld";

export const metadata: Metadata = constructMetadata({
  path: "/services/insurance/general-insurance/",
  title: "Motor & Travel General Insurance | Wealthy Step",
  description:
    "Explore Car Insurance, Two-Wheeler Insurance, and Domestic & International Travel Insurance with Wealthy Step, Hyderabad.",
  keywords: [
    "Motor Insurance Hyderabad",
    "Car Insurance Policies",
    "Two-Wheeler Insurance",
    "International Travel Insurance",
    "Domestic Travel Insurance",
    "Wealthy Step General Insurance",
  ],
});

const faqs = [
  {
    question: "What is Third-Party vs Comprehensive Motor Insurance?",
    answer:
      "Third-Party insurance is mandatory by law in India and covers legal liability to third parties. Comprehensive insurance covers both third-party liability and Own Damage (OD) to your vehicle."
  },
  {
    question: "What add-on covers are available for Car Insurance?",
    answer:
      "Popular add-ons include Zero Depreciation (Bumper to Bumper), Engine Protection, Roadside Assistance (RSA), Return to Invoice (RTI), and Consumables cover."
  },
  {
    question: "Is travel insurance mandatory for international visa processing?",
    answer:
      "Yes, many countries (including Schengen nations) require compliant travel insurance with minimum emergency medical coverage (e.g., EUR 30,000) for visa issuance."
  }
];

export default function GeneralInsurancePage() {
  return (
    <>
      <JsonLd
        data={[
          getServiceSchema({
            name: "Motor & Travel General Insurance",
            description:
              "Car insurance, two-wheeler insurance, and domestic & international travel insurance solutions in Hyderabad and across India.",
            path: "/services/insurance/general-insurance/",
            serviceType: "Motor & Travel Insurance",
          }),
          getBreadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "General Insurance", path: "/services/insurance/general-insurance/" },
          ]),
        ]}
      />
      <ServiceHero
        badge="General Insurance Solutions"
        badgeIcon={Car}
        visualBadge="Motor &amp; Travel"
        visualSecondaryBadge="Comprehensive Cover"
        title="Motor &amp; Travel"
        highlightedTitle="Insurance Options"
        description="Protect your vehicles on the road and travel worldwide with cashless repairs, instant issuance, and 24/7 global assistance."
        themeColor="amber"
        breadcrumbs={[
          { label: "Insurance", href: "/services/insurance/general-insurance/" },
          { label: "General Insurance", href: "/services/insurance/general-insurance/" },
        ]}
        primaryCtaText="Explore General Policies"
        heroImage="/images/services/motor-travel-insurance.jpg"
        heroImageAlt="Motor and International Travel Insurance Protection"
      />

      {/* ── Motor & Travel Solutions (Clean 2x2 Grid) ── */}
      <section className="py-12 md:py-16 bg-white">
        <div className="container mx-auto max-w-[1240px] px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold text-amber-700 uppercase tracking-wider block mb-2">
              Mobility &amp; Journey Protection
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-navy font-heading mb-2">
              Essential Motor &amp; Travel Cover
            </h2>
            <p className="text-text-body text-xs sm:text-sm">
              Legal compliance, cashless repairs, and emergency medical support across every trip.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
            {/* Car Insurance */}
            <div className="bg-[#F8FAFC] rounded-2xl p-6 sm:p-7 border border-gray-200/80 hover:border-amber-300 hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-4">
                <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200">
                  <Car className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80">
                  Motor
                </span>
              </div>
              <h3 className="text-lg font-bold text-navy font-heading mb-2">
                Car Insurance
              </h3>
              <p className="text-xs sm:text-sm text-text-body leading-relaxed mb-4">
                Comprehensive and third-party protection for automobiles covering accidents, theft, and natural disasters.
              </p>
              <ul className="text-xs text-gray-600 space-y-2 pt-4 border-t border-gray-200/70 mb-4">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Cashless repairs at network garages</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Zero Depreciation &amp; Engine Protect</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Instant digital renewal &amp; claims support</span>
                </li>
              </ul>
              <Link href="/contact" className="text-xs font-bold text-amber-800 hover:text-navy transition-colors">
                Inquire About Car Insurance &rarr;
              </Link>
            </div>

            {/* Two-Wheeler Insurance */}
            <div className="bg-[#F8FAFC] rounded-2xl p-6 sm:p-7 border border-gray-200/80 hover:border-amber-300 hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-4">
                <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200">
                  <Navigation className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80">
                  Motor
                </span>
              </div>
              <h3 className="text-lg font-bold text-navy font-heading mb-2">
                Two-Wheeler Insurance
              </h3>
              <p className="text-xs sm:text-sm text-text-body leading-relaxed mb-4">
                Affordable protection for motorcycles and scooters against road accidents, theft, and third-party liability.
              </p>
              <ul className="text-xs text-gray-600 space-y-2 pt-4 border-t border-gray-200/70 mb-4">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Multi-year long-term policy options</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Personal Accident owner-driver cover</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Hassle-free instant policy issuance</span>
                </li>
              </ul>
              <Link href="/contact" className="text-xs font-bold text-amber-800 hover:text-navy transition-colors">
                Inquire About Two-Wheeler Cover &rarr;
              </Link>
            </div>

            {/* Domestic Travel */}
            <div className="bg-[#F8FAFC] rounded-2xl p-6 sm:p-7 border border-gray-200/80 hover:border-sky-300 hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-4">
                <div className="w-11 h-11 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center border border-sky-100">
                  <Luggage className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200/80">
                  Travel
                </span>
              </div>
              <h3 className="text-lg font-bold text-navy font-heading mb-2">
                Domestic Travel Insurance
              </h3>
              <p className="text-xs sm:text-sm text-text-body leading-relaxed mb-4">
                Protects against trip cancellations, flight delays, checked-in baggage loss, and medical emergencies within India.
              </p>
              <ul className="text-xs text-gray-600 space-y-2 pt-4 border-t border-gray-200/70 mb-4">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span>Trip cancellation &amp; missed connections</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span>Accidental medical hospitalization</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span>24/7 domestic travel assistance</span>
                </li>
              </ul>
              <Link href="/contact" className="text-xs font-bold text-sky-700 hover:text-navy transition-colors">
                Explore Domestic Travel &rarr;
              </Link>
            </div>

            {/* International Travel */}
            <div className="bg-[#F8FAFC] rounded-2xl p-6 sm:p-7 border border-gray-200/80 hover:border-sky-300 hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-4">
                <div className="w-11 h-11 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center border border-sky-200">
                  <Plane className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200/80">
                  Travel
                </span>
              </div>
              <h3 className="text-lg font-bold text-navy font-heading mb-2">
                International Travel Insurance
              </h3>
              <p className="text-xs sm:text-sm text-text-body leading-relaxed mb-4">
                Visa-compliant coverage for Schengen, US, UK, and global trips covering overseas hospitalization and passport loss.
              </p>
              <ul className="text-xs text-gray-600 space-y-2 pt-4 border-t border-gray-200/70 mb-4">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span>Embassy visa compliant coverage</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span>Overseas medical cover up to $500k</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span>Single-trip, multi-trip &amp; student plans</span>
                </li>
              </ul>
              <Link href="/contact" className="text-xs font-bold text-sky-700 hover:text-navy transition-colors">
                Explore International Travel &rarr;
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQs */}
      <ServiceFaq faqs={faqs} />

      {/* CTA */}
      <ServiceCta
        title="Need Motor or Travel Insurance?"
        description="Get instant comparative quotes and renewal assistance from Wealthy Step."
        primaryText="Request Policy Details"
      />
    </>
  );
}
