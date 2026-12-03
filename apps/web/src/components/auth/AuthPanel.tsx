"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ROUTES } from "@/lib/routes";

export type AuthMode = "signin" | "signup";

function GoogleIcon() {
  // Google's own mark keeps its brand colours.
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M6.94 8.5a1.56 1.56 0 1 1 0-3.12 1.56 1.56 0 0 1 0 3.12ZM5.62 9.68h2.65V18H5.62V9.68Zm4.31 0h2.54v1.14h.04c.35-.67 1.22-1.38 2.52-1.38 2.69 0 3.19 1.77 3.19 4.07V18h-2.64v-3.99c0-.95-.02-2.17-1.32-2.17-1.32 0-1.52 1.03-1.52 2.1V18H9.93V9.68Z" />
    </svg>
  );
}

/**
 * The sign-in / create-account form, used by the AuthModal on public pages and
 * by the /login page. Must render inside an element with the `landing` class.
 */
export default function AuthPanel({
  mode,
  onModeChange,
  seedEmail = "",
  redirectTo = "/dashboard",
  headingId,
}: {
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  seedEmail?: string;
  /** Same-origin path to open after a successful sign-in. */
  redirectTo?: string;
  headingId?: string;
}) {
  const { signIn, signUp, signInWithGoogle, signInWithLinkedIn, resetPassword } = useAuth();
  const ids = useId();

  const [name, setName] = useState("");
  const [email, setEmail] = useState(seedEmail);
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [resetSent, setResetSent] = useState(false);

  // Switching between sign-in and sign-up clears the form but keeps the email,
  // so "account created, now sign in" doesn't make people type it again.
  useEffect(() => {
    setName("");
    setPassword("");
    setError("");
    setShowPw(false);
    setResetSent(false);
  }, [mode]);

  useEffect(() => {
    setEmail(seedEmail);
  }, [seedEmail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    if (mode === "signup" && !name.trim()) return setError("Please enter your name.");
    if (!email.includes("@") || !email.includes(".")) return setError("Please enter a valid email address.");
    if (password.length < 6) return setError("Password must be at least 6 characters.");

    setLoading(true);
    try {
      if (mode === "signin") {
        await signIn(email, password);
        // Hard navigation so it doesn't race the route guards' soft redirects.
        window.location.replace(redirectTo);
      } else {
        const res = await signUp(email, password, name);
        if (res.needsEmailConfirmation) {
          setSuccessMsg("Account created. Confirm your email from your inbox, then sign in.");
          onModeChange("signin");
          setLoading(false);
        } else {
          window.location.replace(redirectTo);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (!email.includes("@")) return setError("Enter your email address above first.");
    setLoading(true);
    setError("");
    try {
      await resetPassword(email);
      setResetSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reset email.");
    } finally {
      setLoading(false);
    }
  };

  const isSignIn = mode === "signin";

  return (
    <MotionConfig reducedMotion="user">
      <div>
        <p className="t-xs">
          <span className="t-accent">[{isSignIn ? "Sign in" : "Waitlist"}]</span> Ittera
        </p>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            <h2 id={headingId} className="t-l l-auth-title mt-3 pr-8">
              {isSignIn ? "Welcome back" : "Join the waitlist"}
            </h2>
          </motion.div>
        </AnimatePresence>
        {/* Outside the animated block so the switch button keeps keyboard focus. */}
        <p className="t-s mt-3">
          {isSignIn ? "No account? " : "Already have an account? "}
          <button
            type="button"
            onClick={() => onModeChange(isSignIn ? "signup" : "signin")}
            className="t-s-strong underline underline-offset-4 decoration-[var(--l-accent-fill)] hover:text-[var(--l-accent)]"
          >
            {isSignIn ? "Create one free" : "Sign in"}
          </button>
        </p>

        <div className="l-auth-gap grid grid-cols-2 gap-2">
          <button type="button" onClick={signInWithGoogle} disabled={loading} className="l-btn l-btn--sm w-full">
            <GoogleIcon /> Google
          </button>
          <button type="button" onClick={signInWithLinkedIn} disabled={loading} className="l-btn l-btn--sm w-full">
            <LinkedInIcon /> LinkedIn
          </button>
        </div>

        <div className="my-4 flex items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 bg-[var(--l-rule-soft)]" />
          <span className="t-xs t-faint">or email</span>
          <span className="h-px flex-1 bg-[var(--l-rule-soft)]" />
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
          <AnimatePresence initial={false}>
            {!isSignIn && (
              <motion.div
                key="name"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22 }}
                className="overflow-hidden"
              >
                <label htmlFor={`${ids}-name`} className="t-xs">Full name</label>
                <input
                  id={`${ids}-name`}
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  autoComplete="name"
                  className="l-field mt-1.5"
                />
              </motion.div>
            )}
          </AnimatePresence>

          <div>
            <label htmlFor={`${ids}-email`} className="t-xs">Email</label>
            <input
              id={`${ids}-email`}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              autoComplete="email"
              className="l-field mt-1.5"
            />
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={`${ids}-password`} className="t-xs">Password</label>
              {isSignIn && (
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={loading}
                  className={`t-xs hover:text-[var(--l-ink)] ${resetSent ? "t-accent" : "t-faint"}`}
                >
                  {resetSent ? "Reset email sent - check your inbox" : "Forgot password?"}
                </button>
              )}
            </div>
            <div className="relative mt-1.5">
              <input
                id={`${ids}-password`}
                type={showPw ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min. 6 chars)"
                autoComplete={isSignIn ? "current-password" : "new-password"}
                className="l-field pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? "Hide password" : "Show password"}
                className="absolute right-0 top-0 grid h-full w-12 place-items-center t-faint hover:text-[var(--l-ink)]"
              >
                {showPw ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="t-s border-l-2 border-[var(--l-accent-fill)] bg-[var(--l-raised)] px-3 py-2 text-[var(--l-ink)]">
              {error}
            </p>
          )}
          {successMsg && (
            <p role="status" className="t-s border-l-2 border-[var(--l-ink)] bg-[var(--l-raised)] px-3 py-2 text-[var(--l-ink)]">
              {successMsg}
            </p>
          )}

          <button type="submit" disabled={loading} className="l-btn l-btn--solid mt-2 w-full">
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-label="Working" />
            ) : (
              <>
                {isSignIn ? "Sign in to Ittera" : "Create my account"}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </form>

        <p className="t-xs t-faint mt-5">
          By continuing you agree to our{" "}
          <Link href={ROUTES.terms} target="_blank" className="l-legal-link">Terms</Link> and{" "}
          <Link href={ROUTES.privacyPolicy} target="_blank" className="l-legal-link">Privacy Policy</Link>. No spam, ever.
        </p>
      </div>
    </MotionConfig>
  );
}
