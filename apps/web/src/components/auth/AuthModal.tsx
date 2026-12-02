"use client";

import { useEffect, useId } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import AuthPanel from "@/components/auth/AuthPanel";

/** Sign-in / sign-up dialog opened from the landing page, demo and waitlist flows. */
export default function AuthModal() {
  const { authOpen, authMode, authSeedEmail, setAuthMode, closeAuth } = useAuth();
  const headingId = useId();

  // Escape closes.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAuth();
    };
    if (authOpen) window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [authOpen, closeAuth]);

  // Lock page scroll while open.
  useEffect(() => {
    document.body.style.overflow = authOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [authOpen]);

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {authOpen && (
          <motion.div
            key="auth"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          >
            {/* Scrim: neutral so it works over both themes. */}
            <div className="absolute inset-0 bg-[rgba(10,12,16,0.55)]" onClick={closeAuth} aria-hidden="true" />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby={headingId}
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 12, opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
              // `landing` gives the panel the site's tokens; the inline background
              // keeps it opaque when it sits inside another `.landing` page.
              className="landing relative max-h-[calc(100vh-32px)] w-full max-w-[440px] overflow-y-auto border border-[var(--l-rule)] p-6 sm:p-8"
              style={{ background: "var(--l-bg)" }}
            >
              <button
                type="button"
                onClick={closeAuth}
                aria-label="Close"
                className="absolute right-3 top-3 grid h-9 w-9 place-items-center t-faint hover:text-[var(--l-ink)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <AuthPanel mode={authMode} onModeChange={setAuthMode} seedEmail={authSeedEmail} headingId={headingId} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
