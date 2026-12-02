"use client";

import { Suspense, useEffect, useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import GridLines from "@/components/landing/GridLines";
import { supabase } from "@/lib/supabase";
import { ROUTES } from "@/lib/routes";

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

/* Minimal landing-style screen: wordmark, one display line, then the content. */
function CallbackFrame({ title, children }: { title: string; children: React.ReactNode }) {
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
          <h1 className="t-l">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}

function CallbackScreen({ message, failed }: { message: string; failed: boolean }) {
  return (
    <CallbackFrame title={failed ? "Sign-in didn't finish" : "Signing you in…"}>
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
    </CallbackFrame>
  );
}

/* Shown after a password-reset link: the user is signed in and picks a new password. */
function NewPasswordScreen({ onDone }: { onDone: () => void }) {
  const id = useId();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 6) return setError("Password must be at least 6 characters.");
    setSaving(true);
    setError("");
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }
    onDone();
  };

  return (
    <CallbackFrame title="Set a new password">
      <p className="t-s mt-5 max-w-[48ch]">Choose a new password for your Ittera account.</p>
      <form onSubmit={submit} noValidate className="mt-8 flex max-w-[400px] flex-col gap-3">
        <label htmlFor={id} className="t-xs">
          New password
        </label>
        <div className="relative">
          <input
            id={id}
            type={show ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            autoComplete="new-password"
            autoFocus
            className="l-field pr-12"
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Hide password" : "Show password"}
            className="absolute right-0 top-0 grid h-full w-12 place-items-center t-faint hover:text-[var(--l-ink)]"
          >
            {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
        {error && (
          <p role="alert" className="t-s border-l-2 border-[var(--l-accent-fill)] bg-[var(--l-raised)] px-3 py-2 text-[var(--l-ink)]">
            {error}
          </p>
        )}
        <button type="submit" disabled={saving} className="l-btn l-btn--solid mt-2">
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-label="Saving" />
          ) : (
            <>
              Save and continue <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>
    </CallbackFrame>
  );
}

function readHash() {
  if (typeof window === "undefined") return new URLSearchParams();
  return new URLSearchParams(window.location.hash.replace(/^#/, ""));
}

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Errors can come back in the query (PKCE) or the fragment (email links).
  const urlError = searchParams.get("error_description") ?? searchParams.get("error");
  const code = searchParams.get("code");
  const recoveryParam = searchParams.get("recovery") === "1";

  const [asyncError, setAsyncError] = useState<string | null>(null);
  const [recovery, setRecovery] = useState(false);

  const message = urlError ?? asyncError ?? "Completing sign-in…";

  useEffect(() => {
    if (urlError) return;

    const hash = readHash();
    const hashError = hash.get("error_description") ?? hash.get("error");
    let cancelled = false;
    const fail = (text: string) => {
      if (!cancelled) setAsyncError(text);
    };

    if (hashError) {
      // Clear the fragment so a refresh doesn't replay it.
      window.history.replaceState(window.history.state, "", window.location.pathname);
      fail(hashError.replace(/\+/g, " "));
      return;
    }

    const isRecovery = recoveryParam || hash.get("type") === "recovery";
    const hasHashSession = hash.has("access_token");

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" && !cancelled) setRecovery(true);
    });

    const finish = async () => {
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) throw error;
      }
      // Resolves after the client has read any tokens in the URL.
      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();
      if (error) throw error;
      if (cancelled) return;

      if (!session) {
        if (code || hasHashSession || isRecovery) {
          fail("That link didn't sign you in. It may have expired - try again from the home page.");
        } else {
          router.replace(ROUTES.home); // direct visit
        }
        return;
      }
      if (isRecovery) {
        setRecovery(true);
        return;
      }
      // The access gate sends accounts still on the waitlist to their status page.
      router.replace(ROUTES.dashboard);
    };

    finish().catch((error: unknown) => {
      fail(error instanceof Error ? error.message : "Could not complete sign-in. Please try again.");
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [router, code, urlError, recoveryParam]);

  if (recovery && !asyncError) {
    return <NewPasswordScreen onDone={() => window.location.replace(ROUTES.dashboard)} />;
  }
  return <CallbackScreen message={message} failed={Boolean(urlError || asyncError)} />;
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<CallbackScreen message="Completing sign-in…" failed={false} />}>
      <AuthCallbackContent />
    </Suspense>
  );
}
