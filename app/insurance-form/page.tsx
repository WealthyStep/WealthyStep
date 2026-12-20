import { permanentRedirect } from "next/navigation";

export default function LegacyInsuranceFormRedirectPage() {
  permanentRedirect("/health-insurance-form/");
}
