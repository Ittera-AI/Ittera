"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowLeft } from "lucide-react";

import AuthPanel, { type AuthMode } from "@/components/auth/AuthPanel";
import ThemeToggle from "@/components/ui/ThemeToggle";
import GridLines from "@/components/landing/GridLines";
import { safeRedirectPath } from "@/lib/safe-redirect";

function LoginContent() {
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<AuthMode>("signin");
  // Only same-origin paths are allowed for `next` (no open redirects).
  const redirectTo = safeRedirectPath(searchParams.get("next"), "/dashboard");

  return (
    <div className="landing min-h-screen overflow-x-clip">
      <GridLines />
      <header className="l-nav" data-scrolled="true">
        <div className="l-shell flex h-16 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3" aria-label="Back to the Ittera home page">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span
              className="uppercase leading-none text-[22px]"
              style={{
                fontFamily: "var(--font-display), 'Arial Narrow', sans-serif",
                fontVariationSettings: '"wdth" 62, "wght" 800',
                letterSpacing: "-0.02em",
                color: "var(--l-ink)",
              }}
            >
              Ittera
            </span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="relative z-[1] flex min-h-screen items-center justify-center px-4 pb-12 pt-24">
        <div className="w-full max-w-[440px] border border-[var(--l-rule)] p-6 sm:p-8" style={{ background: "var(--l-bg)" }}>
          <AuthPanel mode={mode} onModeChange={setMode} redirectTo={redirectTo} />
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="landing min-h-screen" />}>
      <LoginContent />
    </Suspense>
  );
}
