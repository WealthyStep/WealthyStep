import { constructMetadata } from "@/lib/seo";

export const metadata = constructMetadata({
  path: "/mutual-funds-form/",
  title: "Mutual Funds Account Opening Form (BSE STAR) | Wealthy Step",
  description:
    "Complete your mutual funds onboarding and KYC intake securely with Wealthy Step (AMFI Registered Mutual Fund Distributor ARN-322891).",
});

export default function MutualFundsFormLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
