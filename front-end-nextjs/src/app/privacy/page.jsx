"use client";

import { ShieldCheck } from "lucide-react";
import LegalPage from "@/components/LegalPage";
import { getPrivacyPolicyHtml } from "@/api/terms";

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      description="Learn what account, repository, and operational data PRmate processes and how that information is used to provide reviews, audits, and analysis."
      loadingText="Loading privacy policy..."
      errorTitle="Couldn't load the Privacy Policy"
      badgeText="Legal"
      BadgeIcon={ShieldCheck}
      fetchHtml={getPrivacyPolicyHtml}
    />
  );
}

