import { constructMetadata } from "@/lib/seo";

export const metadata = constructMetadata({
  path: "/life-insurance-form/",
  title: "Life & Term Insurance Proposal Form | Wealthy Step",
  description:
    "Submit your life and term insurance proposal details securely with Wealthy Step for insurer comparison and KYC coordination.",
});

export default function LifeInsuranceFormLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
