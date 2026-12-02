"use client";

import ApprovedAccessGate from "@/components/auth/ApprovedAccessGate";

/** Onboarding is the first step inside the product, so it needs an approved account too. */
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return <ApprovedAccessGate>{children}</ApprovedAccessGate>;
}
