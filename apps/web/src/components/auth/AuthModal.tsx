"use client";

import { useEffect, useId, useRef } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import AuthPanel from "@/components/auth/AuthPanel";
import { lockPageScroll, unlockPageScroll } from "@/lib/scroll-lock";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Sign-in / sign-up dialog opened from the landing page, demo and waitlist flows. */
export default function AuthModal() {
  const { authOpen, authMode, authSeedEmail, setAuthMode, closeAuth } = useAuth();
  const headingId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!authOpen) return;

    // The page behind stays put; only the dialog scrolls.
    lockPageScroll();
    const opener = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeAuth();
        return;
      }
      // Keep Tab inside the dialog.
      if (e.key !== "Tab" || !dialogRef.current) return;
      const items = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null,
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!active || !dialogRef.current.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && (active === first || active === dialogRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
      unlockPageScroll();
      opener?.focus?.({ preventScroll: true });
    };
  }, [authOpen, closeAuth]);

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
            // data-lenis-prevent: wheel and touch inside are left to the browser,
            // so the dialog scrolls natively instead of the page.
            data-lenis-prevent
            className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4"
          >
            {/* Scrim: neutral so it works over both themes. */}
            <div
              className="absolute inset-0 touch-none bg-[rgba(10,12,16,0.6)]"
              onClick={closeAuth}
              aria-hidden="true"
            />

            <motion.div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={headingId}
              tabIndex={-1}
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 12, opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
              // `landing` gives the panel the site's tokens; the inline background
              // keeps it opaque when it sits inside another `.landing` page.
              className="landing l-auth flex w-full max-w-[440px] flex-col border border-[var(--l-rule)] outline-none max-sm:border-x-0 max-sm:border-b-0"
              style={{ background: "var(--l-bg)" }}
            >
              {/* Outside the scroll area, so it never scrolls out of reach. */}
              <button
                type="button"
                onClick={closeAuth}
                aria-label="Close"
                className="absolute right-2 top-2 z-[2] grid h-10 w-10 place-items-center bg-[var(--l-bg)] t-faint hover:text-[var(--l-ink)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="l-auth__body min-h-0 flex-1 overflow-y-auto overscroll-contain">
                <AuthPanel mode={authMode} onModeChange={setAuthMode} seedEmail={authSeedEmail} headingId={headingId} />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
