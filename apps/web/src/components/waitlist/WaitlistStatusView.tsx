"use client";

import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronDown, LogOut, RefreshCw, Share2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import GridLines from "@/components/landing/GridLines";
import GrainOverlay from "@/components/ui/GrainOverlay";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { ROUTES } from "@/lib/routes";
import type { User } from "@/context/AuthContext";

/*
 * Waitlist status, in the landing system (.landing tokens, square rules, big
 * or small type). The seat number is the one figure that matters on the page;
 * everything else is a hairline, a label or one line of text.
 */

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export type WaitlistStats = {
  total_joined: number;
  total_seats: number;
  remaining_seats: number;
  recent_joiners: string[];
};

type Props = {
  user: User;
  waitlistPosition: number | null;
  positionLoading: boolean;
  positionError?: string | null;
  stats: WaitlistStats | null;
  refreshing: boolean;
  justRefreshed: boolean;
  refreshError: string | null;
  onRefresh: () => void;
  onSignOut: () => void;
};

const STEPS = ["Applied", "In review", "Approved"] as const;
const ACTIVE_STEP = 1;

const MODULES = ["Calendar", "Repurpose", "Radar", "Coach"] as const;

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

function useCountUp(target: number | null, reducedMotion: boolean) {
  const [animated, setAnimated] = useState(0);

  useEffect(() => {
    if (target == null) return;
    if (reducedMotion) return;

    let step = 0;
    const steps = 32;
    const duration = 1100;
    const timer = setInterval(() => {
      step += 1;
      setAnimated(Math.round(easeOutCubic(step / steps) * target));
      if (step >= steps) clearInterval(timer);
    }, duration / steps);
    return () => clearInterval(timer);
  }, [target, reducedMotion]);

  if (target == null) return 0;
  if (reducedMotion) return target;
  return animated;
}

function Wordmark() {
  return (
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
  );
}

/* Square-node rail: done steps fill with ink, the current step with orange. */
function StepRail() {
  const reached = `${(ACTIVE_STEP / (STEPS.length - 1)) * 100}%`;

  return (
    <div className="relative" role="list" aria-label="Approval progress">
      <div aria-hidden="true" className="absolute left-0 right-0 top-[7px] h-px bg-[var(--l-rule-soft)]">
        <div className="h-px bg-[var(--l-ink)]" style={{ width: reached }} />
      </div>
      <div className="relative grid grid-cols-3">
        {STEPS.map((label, i) => {
          const done = i < ACTIVE_STEP;
          const active = i === ACTIVE_STEP;
          const align = i === 0 ? "items-start" : i === STEPS.length - 1 ? "items-end" : "items-center";
          return (
            <div
              key={label}
              role="listitem"
              aria-current={active ? "step" : undefined}
              className={`flex flex-col gap-2 ${align}`}
            >
              <span aria-hidden="true" className="relative block h-[15px] w-[15px] border border-[var(--l-rule)] bg-[var(--l-bg)]">
                {(done || active) && (
                  <span
                    className={`absolute inset-[2px] block ${
                      active ? "bg-[var(--l-accent-fill)]" : "bg-[var(--l-ink)]"
                    }`}
                  />
                )}
              </span>
              <span className={`t-xs ${done || active ? "" : "t-faint"}`} style={active ? { color: "var(--l-ink)" } : undefined}>
                <span className="t-faint">0{i + 1}</span> {label}
                {done && <span className="sr-only">, done</span>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ProfileDropdown({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // Close on a press outside the menu or on Escape. (The fixed nav is a
  // containing block for fixed children, so a full-screen backdrop inside it
  // would only cover the bar.)
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="flex h-8 items-center gap-2 border border-[var(--l-rule-soft)] pl-1 pr-2 transition-colors duration-200 hover:border-[var(--l-rule)]"
      >
        <span
          className="t-xs grid h-6 w-6 place-items-center rounded-full bg-[var(--l-ink)]"
          style={{ color: "var(--l-bg)" }}
        >
          {user.initials}
        </span>{" "}
        <span className="t-s hidden sm:block" style={{ color: "var(--l-ink)" }}>
          {user.name.split(" ")[0]}
        </span>{" "}
        <ChevronDown
          aria-hidden="true"
          className="t-faint h-3.5 w-3.5 transition-transform duration-200"
          style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0deg)" }}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE }}
            className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 border border-[var(--l-rule-soft)] bg-[var(--l-bg)]"
          >
            <div className="px-4 py-3">
              <p className="t-s t-s-strong truncate">{user.name}</p>
              <p className="t-s t-faint truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onSignOut();
              }}
              className="t-xs l-rule-t flex w-full items-center gap-3 px-4 py-3 transition-colors duration-200 hover:bg-[var(--l-raised)] hover:text-[var(--l-ink)]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function WaitlistStatusView({
  user,
  waitlistPosition,
  positionLoading,
  positionError,
  stats,
  refreshing,
  justRefreshed,
  refreshError,
  onRefresh,
  onSignOut,
}: Props) {
  const reducedMotion = Boolean(useReducedMotion());
  const [linkCopied, setLinkCopied] = useState(false);
  const displayPosition = useCountUp(waitlistPosition, reducedMotion);
  const firstName = user.name.split(/\s+/)[0] || "there";
  const ahead =
    waitlistPosition != null && waitlistPosition > 1 ? waitlistPosition - 1 : 0;
  const cohortFill =
    stats && stats.total_seats > 0
      ? Math.min(100, Math.round((stats.total_joined / stats.total_seats) * 100))
      : 0;
  // "of 100" only when the seat is inside the cohort the stats describe.
  const seatTotal =
    stats && stats.total_seats > 0 && waitlistPosition != null && waitlistPosition <= stats.total_seats
      ? stats.total_seats
      : null;
  const hasPosition = !positionLoading && waitlistPosition != null;
  const showError = !positionLoading && waitlistPosition == null && Boolean(positionError);
  // The page passes the position error through refreshError as well; show it once.
  const alertMessage = refreshError && refreshError !== positionError ? refreshError : null;

  const reveal = (delay: number) =>
    reducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.55, delay, ease: EASE },
        };

  const handleInviteFriend = async () => {
    const url = `${window.location.origin}/#waitlist`;
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2500);
    } catch {
      window.prompt("Copy this link to invite a friend:", url);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="landing min-h-screen overflow-x-clip">
        <GridLines />
        <GrainOverlay />

        <header className="l-nav" data-scrolled="true">
          <div className="l-shell flex h-16 items-center justify-between gap-4">
            <Link href={ROUTES.waitlistStatus} className="flex items-center">
              <Wordmark />
            </Link>
            <div className="flex items-center gap-3">
              <ThemeToggle />
              <ProfileDropdown user={user} onSignOut={onSignOut} />
            </div>
          </div>
        </header>

        <main className="relative z-[1]">
          <div className="l-shell pb-16 pt-[calc(64px+40px)] lg:pt-[calc(64px+8vh)]">
            <div className="l-grid gap-y-14">
              {/* ── Status ── */}
              <motion.article
                {...reveal(0)}
                className="col-span-12 lg:col-span-8 lg:pr-12"
                aria-labelledby="waitlist-heading"
              >
                <p className="t-xs">
                  <span className="t-accent">[Waitlist]</span> Beta cohort
                </p>

                {hasPosition ? (
                  <h1
                    id="waitlist-heading"
                    className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-2 md:gap-x-5"
                  >
                    <span className="t-l">You&apos;re</span>{" "}
                    <span className="t-xl tabular-nums">
                      <span className="t-accent">#</span>
                      {displayPosition}
                    </span>
                    {seatTotal != null && (
                      <>
                        {" "}
                        <span className="t-l t-faint">of {seatTotal}</span>
                      </>
                    )}
                  </h1>
                ) : (
                  <h1 id="waitlist-heading" className="t-l mt-5 text-balance">
                    {positionLoading ? (
                      <>Loading your spot, {firstName}…</>
                    ) : showError ? (
                      <>We couldn&apos;t load your spot right now.</>
                    ) : (
                      <>You&apos;re in, {firstName}</>
                    )}
                  </h1>
                )}

                <p className="t-s mt-6 max-w-[54ch]">
                  {hasPosition && ahead > 0 && (
                    <>
                      <span className="t-s-strong">{ahead.toLocaleString()}</span>{" "}
                      {ahead === 1 ? "person" : "people"} ahead of you.{" "}
                    </>
                  )}
                  We&apos;ll email you at{" "}
                  <span className="t-s-strong break-words">{user.email}</span>{" "}
                  the moment you&apos;re approved.
                </p>

                <div className="mt-12 max-w-[560px]">
                  <StepRail />
                </div>

                {stats && stats.total_joined > 0 && (
                  <div className="mt-12 max-w-[560px]">
                    <div className="t-xs flex justify-between gap-4">
                      <span>{stats.total_joined.toLocaleString()} in cohort</span>
                      <span>{stats.remaining_seats} seats left</span>
                    </div>
                    <div
                      className="mt-3 h-[3px] bg-[var(--l-rule-soft)]"
                      role="progressbar"
                      aria-valuenow={cohortFill}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Cohort capacity"
                    >
                      <motion.div
                        className="h-full origin-left bg-[var(--l-ink)]"
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: cohortFill / 100 }}
                        transition={reducedMotion ? { duration: 0 } : { duration: 1.1, ease: EASE }}
                      />
                    </div>
                    {stats.recent_joiners.length > 0 && (
                      <div className="mt-4 flex items-center gap-3">
                        <div className="flex -space-x-px" aria-hidden="true">
                          {stats.recent_joiners.slice(0, 5).map((init, idx) => (
                            <span
                              key={`${init}-${idx}`}
                              className="t-xs grid h-6 w-6 place-items-center border border-[var(--l-rule-soft)] bg-[var(--l-bg)]"
                            >
                              {init}
                            </span>
                          ))}
                        </div>
                        <span className="t-xs t-faint">Joined recently</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-10 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={onRefresh}
                    disabled={refreshing}
                    className="l-btn l-btn--solid"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${refreshing ? "motion-safe:animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    {showError ? "Try again" : justRefreshed ? "Up to date" : "Check status"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleInviteFriend()}
                    className="l-btn"
                  >
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    {linkCopied ? "Link copied!" : "Invite a friend"}
                  </button>
                </div>
                {showError && positionError && (
                  <p className="t-xs t-faint mt-4">{positionError}</p>
                )}
                {alertMessage && (
                  <p className="t-xs mt-4" role="alert">
                    {alertMessage}
                  </p>
                )}
              </motion.article>

              {/* ── While you wait ── */}
              <motion.aside
                {...reveal(0.1)}
                className="col-span-12 lg:col-span-4 lg:col-start-9 lg:self-start"
                aria-labelledby="explore-heading"
              >
                <div className="l-box flex flex-col p-6 md:p-8">
                  <p className="t-xs">
                    <span className="t-accent">[Demo]</span> While you wait
                  </p>
                  <h2 id="explore-heading" className="t-s t-s-strong mt-4">
                    Explore the full product
                  </h2>
                  <p className="t-s mt-1">
                    Fully interactive, with sample data. No extra signup required.
                  </p>
                  <ol className="l-rule-b mt-6">
                    {MODULES.map((label, i) => (
                      <li key={label} className="l-rule-t flex items-baseline gap-6 py-3">
                        <span className="t-xs t-faint">0{i + 1}</span>
                        <span className="t-s t-s-strong">{label}</span>
                      </li>
                    ))}
                  </ol>
                  <Link href={ROUTES.demo} className="l-btn mt-8 w-full">
                    Explore the demo
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </motion.aside>
            </div>

            <motion.p {...reveal(0.2)} className="t-s l-rule-t mt-16 pt-6">
              We approve in batches and notify you by email.{" "}
              <span className="t-s-strong">No action needed from your end.</span>
            </motion.p>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}
