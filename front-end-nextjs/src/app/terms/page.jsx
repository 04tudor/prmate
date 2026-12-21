"use client";

import { FileText } from "lucide-react";
import LegalPage from "@/components/LegalPage";
import { getTermsAndConditionsHtml } from "@/api/terms";

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms and Conditions"
      description="Review how PRmate handles platform access, repository integrations, AI-generated feedback, and user responsibilities."
      loadingText="Loading terms..."
      errorTitle="Couldn't load the Terms and Conditions"
      badgeText="Legal"
      BadgeIcon={FileText}
      fetchHtml={getTermsAndConditionsHtml}
    />
  );
}