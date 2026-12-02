"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import GridLines from "@/components/landing/GridLines";
import { supabase } from "@/lib/supabase";

const SLIDE_EASE: [number, number, number, number] = [0.65, 0, 0.35, 1];

/* Thin indeterminate line in the landing style; holds still when motion is reduced. */
function ProgressLine() {
  const reduce = useReducedMotion();
  return (
    <div aria-hidden="true" className="relative h-[2px] w-full overflow-hidden bg-[var(--l-rule-soft)]">
      <motion.span
        className="absolute inset-y-0 left-0 block w-1/3 bg-[var(--l-accent-fill)]"
        initial={{ x: "-100%" }}
        animate={{ x: reduce ? "100%" : "300%" }}
        transition={
          reduce
            ? { duration: 0 }
            : { duration: 1.4, ease: SLIDE_EASE, repeat: Infinity }
        }
      />
    </div>
  );
}

/* Minimal landing-style screen: wordmark, one display line, the message, a progress line. */
function CallbackScreen({ message, failed }: { message: string; failed: boolean }) {
  return (
    <div className="landing flex min-h-screen flex-col overflow-x-clip">
      <GridLines />
      <header className="relative z-[1]">
        <div className="l-shell flex h-16 items-center">
          <Link href="/" className="flex items-center">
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
        </div>
      </header>
      <main className="relative z-[1] flex flex-1 items-center">
        <div className="l-shell pb-16">
          <h1 className="t-l">{failed ? "Sign-in didn't finish" : "Signing you in…"}</h1>
          <p className="t-s mt-5 max-w-[48ch]" role="status">
            {message}
          </p>
          {failed ? (
            <Link href="/" className="l-btn mt-8">
              Back to home
            </Link>
          ) : (
            <div className="mt-8 max-w-[320px]">
              <ProgressLine />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Derive URL-level errors directly - no synchronous setState in effect.
  const urlError = searchParams.get("error");
  const urlErrorDesc = searchParams.get("error_description");
  const code = searchParams.get("code");

  const [asyncError, setAsyncError] = useState<string | null>(null);

  // Displayed message: URL error takes priority, then async error, then default.
  const message = urlError
    ? (urlErrorDesc ?? urlError)
    : asyncError ?? "Completing sign-in…";

  useEffect(() => {
    // URL already carries the error - nothing async to do.
    if (urlError) return;

    // No code and no error means direct visit - send home.
    if (!code) {
      router.replace("/");
      return;
    }

    let cancelled = false;

    supabase.auth
      .exchangeCodeForSession(code)
      .then(async ({ error: sessionError }) => {
        if (cancelled) return;
        if (sessionError) {
          setAsyncError(sessionError.message);
          return;
        }
        await supabase.auth.getSession();
        if (!cancelled) router.replace("/dashboard");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setAsyncError(
          error instanceof Error
            ? error.message
            : "Could not complete sign-in. Please try again.",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [router, code, urlError]);

  return <CallbackScreen message={message} failed={Boolean(urlError || asyncError)} />;
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<CallbackScreen message="Completing sign-in…" failed={false} />}>
      <AuthCallbackContent />
    </Suspense>
  );
}
