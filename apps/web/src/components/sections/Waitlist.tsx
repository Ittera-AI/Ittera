"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";

import SectionLabel from "@/components/landing/SectionLabel";
import Stamp from "@/components/landing/Stamp";
import { useAuth } from "@/context/AuthContext";
import { useLandingScene } from "@/hooks/useLandingScene";
import { gsap } from "@/lib/landing-motion";
import { ROUTES } from "@/lib/routes";
import {
  ensureWaitlistEntry,
  fetchWaitlistMemberStatus,
  fetchWaitlistStats,
} from "@/services/waitlist-access";

type WaitlistStats = {
  total_joined: number;
  total_seats: number;
  remaining_seats: number;
  recent_joiners: string[];
};

type WaitlistMemberStatus = {
  email: string;
  joined: boolean;
  position: number | null;
  total_joined: number;
  total_seats: number;
  remaining_seats: number;
};

function useCounter(target: number, duration = 1800) {
  const [count, setCount] = useState(0);
  const [started, setStarted] = useState(false);
  const countRef = useRef(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    countRef.current = count;
  }, [count]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setStarted(true);
      },
      { threshold: 0.3 },
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!started) return;
    const start = countRef.current;
    if (start === target) return;

    const steps = 60;
    const increment = (target - start) / steps;
    let current = start;

    const interval = window.setInterval(() => {
      current += increment;
      const nextValue =
        increment >= 0 ? Math.min(current, target) : Math.max(current, target);
      setCount(Math.round(nextValue));
      if (nextValue === target) window.clearInterval(interval);
    }, duration / steps);

    return () => window.clearInterval(interval);
  }, [started, target, duration]);

  return { count, ref };
}

const PERKS = [
  { title: "Beta access in Q2 2026", desc: "The first 100 seats test the product before launch." },
  { title: "Early member pricing", desc: "Locked in early, protected as we grow." },
  { title: "Vote on what we build next", desc: "A direct line to the team." },
  { title: "Beta testing cohort", desc: "Reserved for the first 100 members." },
];

export default function Waitlist() {
  const { user, openAuth } = useAuth();
  const root = useRef<HTMLElement>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [profession, setProfession] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [alreadyJoined, setAlreadyJoined] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState(false);
  const [position, setPosition] = useState(0);
  const [error, setError] = useState("");
  const [stats, setStats] = useState<WaitlistStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [memberStatus, setMemberStatus] = useState<WaitlistMemberStatus | null>(null);
  const statsRequestRef = useRef(0);
  const { count, ref } = useCounter(stats?.total_joined ?? 0);

  const refreshStats = useCallback(async () => {
    const requestId = ++statsRequestRef.current;
    setStatsLoading(true);
    setStatsError(null);

    try {
      const nextStats = await fetchWaitlistStats();
      if (statsRequestRef.current === requestId) setStats(nextStats);
    } catch {
      if (statsRequestRef.current === requestId) {
        setStatsError("Live cohort availability is unavailable. Please try again.");
      }
    } finally {
      if (statsRequestRef.current === requestId) setStatsLoading(false);
    }
  }, []);

  // Load aggregate waitlist data through the FastAPI boundary.
  useEffect(() => {
    void refreshStats();
    return () => {
      statsRequestRef.current += 1;
    };
  }, [refreshStats]);

  // Check signed-in membership through the authenticated API boundary.
  useEffect(() => {
    if (!user?.email) {
      setMemberStatus(null);
      return;
    }

    let cancelled = false;
    void fetchWaitlistMemberStatus().then(({ status, error: statusError }) => {
      if (cancelled) return;
      setMemberStatus(status);
      if (statusError) setError(statusError);
    });

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (memberStatus?.joined && memberStatus.position) {
      setPosition(memberStatus.position);
    }
  }, [memberStatus]);

  useEffect(() => {
    if (user?.email && !email) {
      setEmail(user.email);
    }
  }, [email, user]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail.includes("@") || !normalizedEmail.includes(".")) {
      setError("Please enter a valid email address.");
      return;
    }

    setEmail(normalizedEmail);
    setError("");
    setLoading(true);

    try {
      const enrollment = await ensureWaitlistEntry(
        normalizedEmail,
        name,
        profession,
      );

      // Enrollment is committed by the POST. Aggregate availability is a
      // secondary read and must never turn that success into a false failure.
      setPosition(enrollment.position ?? 0);
      setAlreadyJoined(enrollment.alreadyJoined);
      setConfirmationEmail(enrollment.confirmationEmail);
      setSubmitted(true);
      void refreshStats();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Network error. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const progressPct =
    stats && stats.total_seats > 0
      ? Math.min((stats.total_joined / stats.total_seats) * 100, 100)
      : 0;
  const signedInWaitlisted = Boolean(user && memberStatus?.joined);
  const showSuccessState = submitted || signedInWaitlisted;
  const effectivePosition = memberStatus?.position ?? position;
  // The map draws the cohort's real size when known (100 by default), capped so it stays a map.
  const seatCount = Math.min(Math.max(stats?.total_seats ?? 100, 10), 200);
  const takenSeats = stats ? Math.min(stats.total_joined, seatCount) : 0;

  useLandingScene(root, () => {
    gsap.from("[data-count]", {
      yPercent: 50,
      opacity: 0,
      ease: "none",
      scrollTrigger: { trigger: root.current, start: "top 85%", end: "top 35%", scrub: 0.8 },
    });
    gsap.utils.toArray<HTMLElement>("[data-perk]").forEach((perk) => {
      gsap.from(perk, {
        y: 32,
        opacity: 0,
        ease: "none",
        scrollTrigger: { trigger: perk, start: "top 95%", end: "top 70%", scrub: 0.8 },
      });
    });
    // Taken seats fill in, front to back, as the map comes up.
    gsap.from("[data-seat]", {
      scale: 0,
      ease: "none",
      stagger: 0.02,
      scrollTrigger: { trigger: "[data-seats]", start: "top 85%", end: "center 55%", scrub: 0.8 },
    });
    // The stamp turns with the page.
    gsap.fromTo(
      "[data-stamp-ring]",
      { rotation: -90 },
      {
        rotation: 270,
        ease: "none",
        transformOrigin: "50% 50%",
        scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: 0.6 },
      },
    );
  }, [Boolean(stats)]); // rebuild once live stats arrive so the taken seats animate too

  return (
    <section id="waitlist" ref={root} className="l-section">
      <div className="l-shell relative" ref={ref}>
        <SectionLabel index="06">Waitlist</SectionLabel>
        <p className="t-xs mt-6">
          <span className="t-accent">●</span>{" "}
          {stats
            ? `Beta Cohort · ${stats.remaining_seats} seats left`
            : statsLoading
              ? "Beta Cohort · loading availability"
              : "Beta Cohort · availability unavailable"}
        </p>

        <div className="l-grid mt-10 gap-y-16">
          <div className="col-span-12 md:col-span-6">
            <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
              <p data-count className="t-xl tabular-nums leading-none">{stats ? count.toLocaleString() : seatCount}</p>
              <h2 className="t-l pb-1 max-w-[12ch]">
                {stats ? "creators already waiting." : "seats in the first cohort."}
              </h2>
            </div>
            {!stats && !statsLoading && <p className="t-xs t-faint mt-4">Live cohort count unavailable.</p>}

            {/* One square per beta seat. Taken seats fill in as the map scrolls into view. */}
            <div className="relative mt-10 max-w-[540px]">
              <div
                data-seats
                className="l-seats"
                role="img"
                aria-label={
                  stats
                    ? `Seat map: ${takenSeats} of ${seatCount} beta seats taken`
                    : `Seat map of the ${seatCount} beta seats; live availability is not loaded`
                }
              >
                {Array.from({ length: seatCount }).map((_, i) => {
                  const seat = i + 1;
                  const state = !stats
                    ? "is-unknown"
                    : showSuccessState && seat === effectivePosition
                      ? "is-yours"
                      : seat <= takenSeats
                        ? "is-taken"
                        : seat === takenSeats + 1 && !showSuccessState
                          ? "is-next"
                          : "";
                  return <span key={seat} data-seat={state === "is-taken" ? "" : undefined} className={`l-seat ${state}`} />;
                })}
              </div>
              {stats && (
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 t-xs" aria-hidden="true">
                <span className="flex items-center gap-2"><span className="l-seat is-taken inline-block h-2.5 w-2.5" /> Taken</span>
                <span className="flex items-center gap-2"><span className="l-seat inline-block h-2.5 w-2.5" /> Open</span>
                <span className="flex items-center gap-2">
                  <span className="l-seat is-next inline-block h-2.5 w-2.5" /> {showSuccessState ? "Yours" : "Next seat"}
                </span>
              </div>
              )}
              <Stamp
                text="Early access · Beta cohort · No credit card · "
                className="absolute -bottom-10 right-0 h-24 w-24 md:-bottom-16 md:-right-16 md:h-32 md:w-32"
              />
            </div>
          </div>

          <div className="col-span-12 md:col-start-8 md:col-span-5">
            <p className="t-s t-measure">
              The first 100 people get into the beta, test Ittera before anyone else and shape how it feels at
              launch.
            </p>

            <div className="mt-8">
              {stats ? (
                <>
                  <div className="flex justify-between t-xs">
                    <span>{stats.total_joined} joined</span>
                    <span className="t-accent">{stats.remaining_seats} seats remaining</span>
                  </div>
                  <div className="mt-3 h-[3px] bg-[var(--l-rule-soft)]">
                    <div className="h-full bg-[var(--l-ink)]" style={{ width: `${progressPct}%` }} />
                  </div>
                  <p className="t-xs t-faint mt-2 text-right">{stats.total_seats} total seats</p>
                </>
              ) : (
                <div className="l-box p-4" role="status">
                  <p className="t-s">{statsLoading ? "Loading live cohort availability…" : statsError}</p>
                  {!statsLoading && (
                    <button
                      type="button"
                      onClick={() => void refreshStats()}
                      className="t-xs t-accent mt-3 underline underline-offset-4"
                    >
                      Retry live cohort stats
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="mt-10">
              {showSuccessState ? (
                <div className="l-box p-6" aria-live="polite">
                  <p className="t-s t-s-strong">
                    {signedInWaitlisted && !submitted
                      ? `You're already #${effectivePosition} on the list.`
                      : alreadyJoined
                        ? `You're already #${effectivePosition} on the list.`
                        : `You're #${effectivePosition} on the list.`}
                  </p>
                  <p className="t-s mt-2">
                    {signedInWaitlisted && !submitted
                      ? "Your account is already linked to a waitlist spot. We'll keep you updated here and by email."
                      : alreadyJoined
                        ? "That email is already locked in. Sign in or create your Ittera account with the same email to follow your beta status."
                        : confirmationEmail
                          ? "Check your inbox for a confirmation email. If it isn't there in a minute, check your spam folder."
                          : "Your seat is saved. Create an Ittera account with this email to follow your beta status."}
                  </p>
                  {signedInWaitlisted ? (
                    <p className="t-xs mt-5">
                      Signed in as {memberStatus?.email}. Current beta status: #{effectivePosition}.
                    </p>
                  ) : (
                    <div className="mt-6 flex flex-wrap gap-2">
                      <button type="button" onClick={() => openAuth("signup", email)} className="l-btn l-btn--solid l-btn--sm">
                        Create account to track status <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button type="button" onClick={() => openAuth("signin", email)} className="l-btn l-btn--sm">
                        Sign in instead
                      </button>
                    </div>
                  )}
                  <a
                    href={`https://twitter.com/intent/tweet?text=Just%20joined%20the%20%40itteraai%20waitlist%20-%20an%20AI%20content%20strategy%20engine%20for%20creators.%20Spot%20%23${effectivePosition}.`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="l-btn l-btn--sm mt-2"
                  >
                    Share on X <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      aria-label="Your name"
                      className="l-field"
                    />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); setError(""); }}
                      placeholder="your@email.com"
                      aria-label="Email address"
                      required
                      className="l-field"
                    />
                  </div>
                  <select
                    value={profession}
                    onChange={(e) => setProfession(e.target.value)}
                    aria-label="What best describes you?"
                    className="l-field"
                    style={{ color: profession ? "var(--l-ink)" : "var(--l-faint)" }}
                  >
                    <option value="" disabled>What best describes you?</option>
                    <option value="Creator / Influencer">Creator / Influencer</option>
                    <option value="Founder / Entrepreneur">Founder / Entrepreneur</option>
                    <option value="Working Professional">Working Professional</option>
                    <option value="Marketer">Marketer</option>
                    <option value="Developer">Developer</option>
                    <option value="Startup">Startup</option>
                    <option value="Agency">Agency</option>
                    <option value="Company">Company</option>
                    <option value="MSME">MSME</option>
                    <option value="Student">Student</option>
                    <option value="Other">Other</option>
                  </select>
                  {error && <p className="t-xs t-accent" role="alert">{error}</p>}
                  <button type="submit" disabled={loading} className="l-btn l-btn--solid mt-2 w-full">
                    {loading ? (
                      <span className="t-xs" style={{ color: "inherit" }}>Joining…</span>
                    ) : (
                      <>
                        Claim my seat
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                  <p className="t-xs t-faint mt-2">
                    No spam · Unsubscribe anytime ·{" "}
                    <Link href={ROUTES.privacyPolicy} className="l-legal-link">Privacy</Link>
                  </p>
                </form>
              )}
            </div>

            <ol className="mt-14">
              {PERKS.map((perk, i) => (
                <li key={perk.title} data-perk className="l-rule-t flex gap-6 py-5">
                  <span className="t-xs t-accent pt-[3px]">0{i + 1}</span>
                  <div>
                    <p className="t-s t-s-strong">{perk.title}</p>
                    <p className="t-s mt-1">{perk.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
