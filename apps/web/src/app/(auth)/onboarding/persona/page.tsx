"use client";

import { useState, useEffect, type FC, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { api, PersonaProfile } from "@/lib/api";
import { connectWithOAuthPopup } from "@/lib/oauth-popup";
import { PersonaResults } from "@/components/persona/PersonaResults";
import { supabase } from "@/lib/supabase";
import { ROUTES } from "@/lib/routes";
import ThemeToggle from "@/components/ui/ThemeToggle";
import GridLines from "@/components/landing/GridLines";
import GrainOverlay from "@/components/ui/GrainOverlay";
import { AlertCircle, ArrowLeft, ArrowRight, Check, ExternalLink, Loader2 } from "lucide-react";

// ─── Platform brand icons ─────────────────────────────────────────────────────

function XIcon({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function LinkedInIcon({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  );
}

function InstagramIcon({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
    </svg>
  );
}

// ─── Platform config ──────────────────────────────────────────────────────────

type PlatformId = "twitter" | "linkedin" | "instagram";

const PLATFORMS: {
  id: PlatformId;
  name: string;
  icon: FC<{ size?: number; className?: string }>;
  tagline: string;
  perks: string[];
  recommended?: boolean;
}[] = [
  {
    id: "twitter",
    name: "X / Twitter",
    icon: XIcon,
    tagline: "Your voice at its rawest",
    perks: ["Tone & language style", "Topic patterns", "Engagement signals"],
    recommended: true,
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    icon: LinkedInIcon,
    tagline: "Your professional narrative",
    perks: ["Career positioning", "B2B audience fit", "Authority signals"],
  },
  {
    id: "instagram",
    name: "Instagram",
    icon: InstagramIcon,
    tagline: "Your visual identity",
    perks: ["Aesthetic & vibe", "Community style", "Content pacing"],
  },
];

// What the persona engine reads (welcome step).
const SIGNALS = ["Tone", "Pillars", "Audience"] as const;

// ─── Loading phrases ──────────────────────────────────────────────────────────

const LOADING_PHRASES = [
  "Fetching your public content...",
  "Reading your voice and tone...",
  "Mapping content patterns...",
  "Identifying audience signals...",
  "Discovering content pillars...",
  "Synthesizing insights with AI...",
  "Finalizing your persona...",
];

// ─── Main page ────────────────────────────────────────────────────────────────

type WizardStep = "welcome" | "connect" | "loading" | "results";

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null) {
    const detail = "detail" in error ? error.detail : undefined;
    if (typeof detail === "string") return detail;
  }
  return "Something went wrong.";
}

export default function PersonaOnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<WizardStep>("welcome");

  // Connected accounts: platformId -> username
  const [connected, setConnected] = useState<Partial<Record<PlatformId, string>>>({});
  // Which platform is currently in OAuth popup
  const [connecting, setConnecting] = useState<PlatformId | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);

  // Context fields - consent is now implied at connect step

  // Loading
  const [loadingPhrase, setLoadingPhrase] = useState(LOADING_PHRASES[0]);
  const [loadingProgress, setLoadingProgress] = useState(0);

  // Results
  const [persona, setPersona] = useState<PersonaProfile | null>(null);

  // Load existing connections on mount
  useEffect(() => {
    api.connect.status().then((list) => {
      const map: Partial<Record<PlatformId, string>> = {};
      list.forEach((c) => {
        if (["twitter", "linkedin", "instagram"].includes(c.platform)) {
          map[c.platform as PlatformId] = c.platform_username || c.platform;
        }
      });
      if (Object.keys(map).length) setConnected(map);
    }).catch(() => {});
  }, []);

  // Loading animation
  useEffect(() => {
    if (step !== "loading") return;
    let i = 0;
    const t = setInterval(() => {
      i = Math.min(i + 1, LOADING_PHRASES.length - 1);
      setLoadingPhrase(LOADING_PHRASES[i]);
      setLoadingProgress(Math.round((i / (LOADING_PHRASES.length - 1)) * 100));
    }, 1800);
    return () => clearInterval(t);
  }, [step]);

  const connectedCount = Object.keys(connected).length;

  async function handleConnect(platformId: PlatformId) {
    setConnectError(null);
    setConnecting(platformId);
    try {
      const result = await connectWithOAuthPopup(platformId);
      setConnected((prev) => ({
        ...prev,
        [platformId]: result.username || platformId,
      }));
    } catch (error: unknown) {
      setConnectError(getErrorMessage(error) || "Could not start the connection. Please try again.");
    } finally {
      setConnecting(null);
    }
  }

  async function handleDisconnect(platformId: PlatformId) {
    await api.connect.disconnect(platformId).catch(() => {});
    setConnected((prev) => {
      const next = { ...prev };
      delete next[platformId];
      return next;
    });
  }

  async function handleBuild() {
    if (connectedCount === 0) return;
    setStep("loading");
    setLoadingProgress(0);
    try {
      await api.persona.startOnboarding();

      // Add connected platforms as persona sources, avoiding duplicates
      const existingSources = await api.persona.listSources();
      for (const [id, username] of Object.entries(connected) as [PlatformId, string][]) {
        const urlMap: Record<PlatformId, string> = {
          twitter: `https://x.com/${username}`,
          linkedin: `https://linkedin.com/in/${username}`,
          instagram: `https://instagram.com/${username}`,
        };
        const url = urlMap[id];
        if (!existingSources.some(s => s.url === url)) {
          await api.persona.addSource({ source_type: id, url });
        }
      }
      await api.persona.scrape();
      const result = await api.persona.analyze();

      const { data: { session } } = await supabase.auth.getSession();
      const fullName =
        (session?.user?.user_metadata?.full_name as string | undefined) ||
        (session?.user?.user_metadata?.name as string | undefined) ||
        session?.user?.email?.split("@")[0] ||
        "User";
      const primaryPlatform: PlatformId =
        "twitter" in connected ? "twitter" :
        "linkedin" in connected ? "linkedin" :
        "instagram" in connected ? "instagram" : "linkedin";

      await api.auth.onboarding({
        full_name: fullName,
        niche: result.niche || result.target_audience || "Content strategy",
        primary_platform: primaryPlatform,
      });
      setPersona(result);
      setStep("results");
    } catch (err: unknown) {
      alert(getErrorMessage(err));
      setStep("connect");
    }
  }

  // ── Results ──
  if (step === "results" && persona) {
    return (
      <OnboardingShell step={2} view="results">
        <div className="mt-10 md:mt-16">
          <PersonaResults persona={persona} onConfirm={() => router.push("/dashboard")} />
        </div>
      </OnboardingShell>
    );
  }

  // ── Loading ──
  if (step === "loading") {
    const phraseIndex = Math.max(0, LOADING_PHRASES.indexOf(loadingPhrase));
    return (
      <OnboardingShell step={2} view="loading">
        <div className="l-grid mt-10 gap-y-10 md:mt-16">
          <div className="col-span-12 lg:col-span-5">
            <h1 className="t-l">Building your persona</h1>
            <p className="t-s t-measure mt-6">Keep this tab open while Ittera reads your content.</p>
            <p className="sr-only" aria-live="polite">
              {loadingPhrase}
            </p>
          </div>

          <div className="col-span-12 lg:col-start-7 lg:col-span-6">
            <div className="l-stage">
              <div className="l-stage__bar t-xs justify-between">
                <span className="flex items-center gap-3">
                  <WindowDots />
                  <span className="t-faint">Ittera Persona Engine</span>
                </span>
                <span className="tabular-nums">{loadingProgress}% complete</span>
              </div>
              <div className="p-4 md:p-5">
                <div
                  role="progressbar"
                  aria-label="Persona progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={loadingProgress}
                  className="h-[3px] w-full bg-[var(--l-rule-soft)]"
                >
                  <div
                    className="h-full bg-[var(--l-accent-fill)] transition-[width] duration-700 ease-out"
                    style={{ width: `${loadingProgress}%` }}
                  />
                </div>
                <ol className="mt-4">
                  {LOADING_PHRASES.map((phrase, i) => {
                    const done = i < phraseIndex;
                    const active = i === phraseIndex;
                    return (
                      <li
                        key={phrase}
                        className="l-rule-t flex items-center gap-3 py-3"
                        style={{ color: active ? "var(--l-ink)" : done ? "var(--l-soft)" : "var(--l-faint)" }}
                      >
                        <span className={`l-demo-check shrink-0 ${done ? "is-done" : ""}`} aria-hidden="true">
                          {done ? (
                            <Check className="h-2.5 w-2.5" />
                          ) : active ? (
                            <Loader2 className="h-2.5 w-2.5 animate-spin" />
                          ) : null}
                        </span>
                        <span className={`t-s ${active ? "t-s-strong" : ""}`} style={{ color: "inherit" }}>
                          {phrase}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
          </div>
        </div>
      </OnboardingShell>
    );
  }

  // ── Welcome ──
  if (step === "welcome") {
    return (
      <OnboardingShell step={1} view="welcome">
        <div className="l-grid mt-10 items-center gap-y-12 md:mt-16">
          <div className="col-span-12 lg:col-span-6">
            <h1 className="t-l">Clone your Digital Voice</h1>
            <p className="t-s t-measure mt-6">
              Connect the platforms where you create. Ittera reads your real posts and builds the persona behind
              your whole content strategy.
            </p>
            <button type="button" onClick={() => setStep("connect")} className="l-btn l-btn--solid mt-8">
              Choose your sources
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="col-span-12 lg:col-start-8 lg:col-span-5">
            <div className="l-stage">
              <div className="l-stage__bar t-xs justify-between">
                <span className="flex items-center gap-3">
                  <WindowDots />
                  <span className="t-faint">Ittera Persona Engine</span>
                </span>
              </div>
              <ul className="l-demo-cells !border-0">
                {SIGNALS.map((label, i) => (
                  <li key={label} className="l-demo-cell flex items-center gap-4">
                    <span className="t-xs t-faint">{pad(i + 1)}</span>
                    <span className="t-s t-s-strong w-20 shrink-0">{label}</span>
                    <span aria-hidden="true" className="l-hatch h-6 flex-1 border border-[var(--l-rule-soft)]" />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </OnboardingShell>
    );
  }

  // ── Connect step ──
  if (step === "connect") {
    return (
      <OnboardingShell step={1} view="connect">
        <div className="mt-10 md:mt-16">
          <div className="l-grid items-end gap-y-6">
            <h1 className="t-l col-span-12 lg:col-span-7">Select your sources</h1>
            <p className="t-s t-measure col-span-12 lg:col-start-9 lg:col-span-4">
              Connect the platforms where you&apos;re most active. Ittera studies your best posts to learn your voice.
            </p>
          </div>

          {/* Error */}
          {connectError && (
            <div
              role="alert"
              className="mt-8 flex items-start gap-3 border-l-[3px] p-4"
              style={{ background: "var(--l-raised)", borderLeftColor: "var(--l-accent-fill)" }}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 t-accent" aria-hidden="true" />
              <p className="t-s t-s-strong">{connectError}</p>
            </div>
          )}

          {/* Platform cells */}
          <ul className="l-demo-cells mt-10 md:grid-cols-3">
            {PLATFORMS.map((platform) => {
              const Icon = platform.icon;
              const isConnected = !!connected[platform.id];
              const isConnecting = connecting === platform.id;

              return (
                <li
                  key={platform.id}
                  className="l-demo-cell flex flex-col border-t-[3px]"
                  style={{
                    background: isConnected ? "var(--l-raised)" : undefined,
                    borderTopColor: isConnected ? "var(--l-accent-fill)" : "transparent",
                  }}
                >
                  <div className="flex items-start justify-between gap-4">
                    <span
                      className="grid h-11 w-11 place-items-center border border-[var(--l-rule-soft)]"
                      style={{ color: "var(--l-ink)" }}
                    >
                      <Icon size={18} />
                    </span>
                    {platform.recommended && (
                      <span className="t-xs border border-[var(--l-rule-soft)] px-2 py-1">Recommended</span>
                    )}
                  </div>

                  <h2 className="t-s t-s-strong mt-6">{platform.name}</h2>
                  <p className="t-s mt-1">{platform.tagline}</p>

                  <ul className="mt-5">
                    {platform.perks.map((perk) => (
                      <li key={perk} className="l-rule-t t-xs t-faint py-2.5">
                        {perk}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto pt-6">
                    {isConnected ? (
                      <div className="l-rule-t flex items-center justify-between gap-3 pt-4">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="l-demo-check is-done shrink-0" aria-hidden="true">
                            <Check className="h-2.5 w-2.5" />
                          </span>
                          <span className="t-s t-s-strong truncate">@{connected[platform.id]}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDisconnect(platform.id)}
                          className="l-btn l-btn--sm shrink-0"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleConnect(platform.id)}
                        disabled={isConnecting}
                        className="l-btn w-full"
                      >
                        {isConnecting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            Connecting...
                          </>
                        ) : (
                          <>
                            <ExternalLink className="h-4 w-4" aria-hidden="true" />
                            Connect {platform.name}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Actions */}
          <div className="l-rule-t mt-10 flex flex-col gap-6 pt-6 md:flex-row md:items-start md:justify-between">
            <button type="button" onClick={() => setStep("welcome")} className="l-btn self-start">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>
            <div className="flex flex-col gap-3 md:items-end">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 md:justify-end">
                {connectedCount > 0 ? (
                  <p className="t-xs flex items-center gap-2">
                    <span className="inline-block h-2.5 w-2.5 bg-[var(--l-accent-fill)]" aria-hidden="true" />
                    {connectedCount} source{connectedCount > 1 ? "s" : ""} connected
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      sessionStorage.setItem("skipped_onboarding", "true");
                      router.push("/dashboard");
                    }}
                    className="t-xs py-2 underline underline-offset-4 transition-colors hover:text-[color:var(--l-ink)]"
                  >
                    Skip for now
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleBuild}
                  disabled={connectedCount === 0}
                  className="l-btn l-btn--solid"
                  style={connectedCount === 0 ? { cursor: "not-allowed" } : undefined}
                >
                  Extract Persona
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="t-xs t-faint max-w-[340px] md:text-right">
                By continuing, you agree that Ittera&apos;s AI may analyse your posts to build your persona. See our{" "}
                <Link href={ROUTES.privacyPolicy} target="_blank" className="l-legal-link">
                  Privacy Policy
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </OnboardingShell>
    );
  }

  return null;
}

// ─── Page shell (landing design system) ───────────────────────────────────────

const ONBOARDING_STEPS = ["Foundation", "Sources", "Persona"] as const;
const EASE = [0.23, 1, 0.32, 1] as const;
const pad = (n: number) => String(n).padStart(2, "0");

function WindowDots() {
  return (
    <span className="flex gap-1.5" aria-hidden="true">
      <span className="h-2 w-2 border border-[var(--l-rule)]" />
      <span className="h-2 w-2 border border-[var(--l-rule)]" />
      <span className="h-2 w-2 bg-[var(--l-accent-fill)]" />
    </span>
  );
}

function OnboardingShell({ step, view, children }: { step: number; view: string; children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="landing min-h-screen overflow-x-clip">
        <GridLines />
        <GrainOverlay />

        <header className="l-nav" data-scrolled="true">
          <div className="l-shell flex h-16 items-center justify-between gap-4">
            <Link href="/" className="flex items-center" aria-label="Ittera home">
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
            <p className="t-xs max-md:hidden">
              <span className="t-accent" aria-hidden="true">●</span> Onboarding
            </p>
            <ThemeToggle />
          </div>
        </header>

        <main className="l-shell relative z-[1] pb-16 pt-[calc(64px+24px)] md:pb-24 md:pt-[calc(64px+5vh)]">
          <StepRail current={step} />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: EASE }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </MotionConfig>
  );
}

function StepRail({ current }: { current: number }) {
  return (
    <ol
      aria-label="Onboarding progress"
      className="grid grid-cols-3 gap-px border border-[var(--l-rule-soft)] bg-[var(--l-rule-soft)]"
    >
      {ONBOARDING_STEPS.map((label, i) => {
        const isCurrent = i === current;
        const isDone = i < current;
        return (
          <li
            key={label}
            aria-current={isCurrent ? "step" : undefined}
            className="flex flex-col gap-1.5 border-b-[3px] px-3 py-3 sm:flex-row sm:items-center sm:gap-3 md:px-4"
            style={{
              background: isCurrent ? "var(--l-bg)" : "var(--l-raised)",
              borderBottomColor: isCurrent ? "var(--l-accent-fill)" : "transparent",
              color: isCurrent ? "var(--l-ink)" : isDone ? "var(--l-soft)" : "var(--l-faint)",
            }}
          >
            <span className="t-xs t-accent">{pad(i + 1)}</span>
            <span className="t-xs flex-1" style={{ color: "inherit" }}>
              {label}
            </span>
            <span className={`l-demo-check max-sm:!hidden ${isDone ? "is-done" : ""}`} aria-hidden="true">
              {isDone && <Check className="h-2.5 w-2.5" />}
            </span>
            {isDone && <span className="sr-only">(done)</span>}
          </li>
        );
      })}
    </ol>
  );
}
