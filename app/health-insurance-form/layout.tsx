import { constructMetadata } from "@/lib/seo";

export const metadata = constructMetadata({
  path: "/health-insurance-form/",
  title: "Health Insurance Proposal & 80D Intake Form | Wealthy Step",
  description:
    "Submit your personal and family health insurance proposal details securely with Wealthy Step for plan comparison and underwriting coordination.",
});

export default function HealthInsuranceFormLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
