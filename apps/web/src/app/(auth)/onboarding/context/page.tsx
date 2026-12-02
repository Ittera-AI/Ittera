"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { AlertCircle, ArrowRight, Check, Loader2 } from "lucide-react";
import { api, ApiError, type UpdatePermanentContextRequest } from "@/lib/api";
import ThemeToggle from "@/components/ui/ThemeToggle";
import GridLines from "@/components/landing/GridLines";
import GrainOverlay from "@/components/ui/GrainOverlay";

type PlatformId = "linkedin" | "twitter" | "instagram";

const PLATFORMS: { id: PlatformId; label: string }[] = [
  { id: "linkedin", label: "LinkedIn" },
  { id: "twitter", label: "X / Twitter" },
  { id: "instagram", label: "Instagram" },
];

interface FormState {
  brand_name: string;
  niche: string;
  primary_platform: PlatformId;
  bio: string;
  target_audience: string;
  content_mission: string;
}

const EMPTY: FormState = {
  brand_name: "",
  niche: "",
  primary_platform: "linkedin",
  bio: "",
  target_audience: "",
  content_mission: "",
};

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.detail;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

export default function ContextOnboardingPage() {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Prefill from the user's existing permanent context (idempotent re-entry).
  useEffect(() => {
    let active = true;
    api.context
      .get()
      .then((ctx) => {
        if (!active) return;
        const p = ctx.permanent;
        setForm({
          brand_name: p.brand_name ?? "",
          niche: p.niche ?? "",
          primary_platform: (p.primary_platform as PlatformId) || "linkedin",
          bio: p.bio ?? "",
          target_audience: p.target_audience ?? "",
          content_mission: p.content_mission ?? "",
        });
      })
      .catch(() => {
        /* No existing context yet - start from an empty form. */
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  const canContinue = form.bio.trim().length > 0 && form.target_audience.trim().length > 0;

  async function handleSave(next: "persona" | "dashboard") {
    if (!canContinue || saving) return;
    setSaving(true);
    setError(null);
    const payload: UpdatePermanentContextRequest = {
      brand_name: form.brand_name.trim() || null,
      niche: form.niche.trim() || null,
      primary_platform: form.primary_platform,
      bio: form.bio.trim(),
      target_audience: form.target_audience.trim(),
      content_mission: form.content_mission.trim() || null,
    };
    try {
      await api.context.updatePermanent(payload);
      router.push(next === "persona" ? "/onboarding/persona" : "/dashboard");
    } catch (err: unknown) {
      setError(getErrorMessage(err));
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <OnboardingShell step={0} view="loading">
        <p role="status" className="t-xs mt-12 flex items-center gap-3 md:mt-16">
          <Loader2 className="h-4 w-4 animate-spin t-accent" aria-hidden="true" />
          Loading your context
        </p>
      </OnboardingShell>
    );
  }

  // Disabled only because the form is incomplete, not because it is busy.
  const blockedCursor = !canContinue && !saving ? { cursor: "not-allowed" } : undefined;

  return (
    <OnboardingShell step={0} view="form">
      <div className="l-grid mt-10 gap-y-10 md:mt-16">
        {/* The one question */}
        <div className="col-span-12 self-start lg:sticky lg:top-[calc(64px+40px)] lg:col-span-5">
          <h1 className="t-l">Tell us who you are</h1>
          <p className="t-s t-measure mt-6">
            This is your <strong>permanent context</strong> - the identity behind every piece Ittera helps you
            create. It never changes unless you say so.
          </p>
        </div>

        {/* Form */}
        <div className="col-span-12 lg:col-start-7 lg:col-span-6">
          {error && <ErrorNote>{error}</ErrorNote>}

          <div className="l-demo-cells sm:grid-cols-2">
            <Field id="ctx-brand" label="Brand or name" hint="Personal or company brand">
              <input
                id="ctx-brand"
                type="text"
                value={form.brand_name}
                onChange={(e) => update("brand_name", e.target.value)}
                placeholder="e.g. Jane Doe or Iterra"
                aria-describedby="ctx-brand-hint"
                className="l-field"
              />
            </Field>

            <Field id="ctx-niche" label="Niche" hint="Your primary topic area">
              <input
                id="ctx-niche"
                type="text"
                value={form.niche}
                onChange={(e) => update("niche", e.target.value)}
                placeholder="e.g. B2B SaaS growth"
                aria-describedby="ctx-niche-hint"
                className="l-field"
              />
            </Field>

            <Field id="ctx-platform" label="Primary platform" hint="Where you publish most" group className="sm:col-span-2">
              <div
                role="group"
                aria-labelledby="ctx-platform-label"
                aria-describedby="ctx-platform-hint"
                className="grid grid-cols-1 gap-px border border-[var(--l-rule-soft)] bg-[var(--l-rule-soft)] min-[360px]:grid-cols-3"
              >
                {PLATFORMS.map((p) => {
                  const active = form.primary_platform === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => update("primary_platform", p.id)}
                      className="l-demo-seg inline-flex w-full items-center justify-center gap-2 whitespace-nowrap max-sm:!px-2"
                    >
                      {active && (
                        <span
                          className="inline-block h-1.5 w-1.5 bg-[var(--l-accent-fill)] max-sm:hidden"
                          aria-hidden="true"
                        />
                      )}
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field id="ctx-bio" label="Bio" hint="2–4 sentences, in your own words" required className="sm:col-span-2">
              <textarea
                id="ctx-bio"
                value={form.bio}
                onChange={(e) => update("bio", e.target.value)}
                rows={3}
                placeholder="Who you are and what you bring to your audience."
                aria-required="true"
                aria-describedby="ctx-bio-hint"
                className={TEXTAREA}
              />
            </Field>

            <Field id="ctx-audience" label="Target audience" hint="Who you create for" required className="sm:col-span-2">
              <textarea
                id="ctx-audience"
                value={form.target_audience}
                onChange={(e) => update("target_audience", e.target.value)}
                rows={2}
                placeholder="e.g. Early-stage founders and product leaders scaling their first GTM motion."
                aria-required="true"
                aria-describedby="ctx-audience-hint"
                className={TEXTAREA}
              />
            </Field>

            <Field
              id="ctx-mission"
              label="Content mission"
              hint="Why you create - the change you drive"
              className="sm:col-span-2"
            >
              <textarea
                id="ctx-mission"
                value={form.content_mission}
                onChange={(e) => update("content_mission", e.target.value)}
                rows={2}
                placeholder="e.g. Help technical founders communicate value without the jargon."
                aria-describedby="ctx-mission-hint"
                className={TEXTAREA}
              />
            </Field>
          </div>

          {/* Actions */}
          <div className="l-rule-t mt-8 flex flex-col-reverse gap-4 pt-6 sm:flex-row sm:items-start sm:justify-between">
            <button
              type="button"
              onClick={() => handleSave("dashboard")}
              disabled={!canContinue || saving}
              className="l-btn"
              style={blockedCursor}
            >
              Save &amp; finish later
            </button>

            <div className="flex flex-col gap-2 sm:items-end">
              <button
                type="button"
                onClick={() => handleSave("persona")}
                disabled={!canContinue || saving}
                className="l-btn l-btn--solid"
                style={blockedCursor}
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Saving...
                  </>
                ) : (
                  <>
                    Continue to Persona
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
              {!canContinue && <p className="t-xs t-faint">Bio and target audience are required.</p>}
            </div>
          </div>
        </div>
      </div>
    </OnboardingShell>
  );
}

// ─── Page shell (landing design system) ───────────────────────────────────────

const ONBOARDING_STEPS = ["Foundation", "Sources", "Persona"] as const;
const EASE = [0.23, 1, 0.32, 1] as const;
const pad = (n: number) => String(n).padStart(2, "0");

const TEXTAREA = "l-field !h-auto !py-3 resize-none leading-relaxed";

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

function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="mb-6 flex items-start gap-3 border-l-[3px] p-4"
      style={{ background: "var(--l-raised)", borderLeftColor: "var(--l-accent-fill)" }}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 t-accent" aria-hidden="true" />
      <p className="t-s t-s-strong">{children}</p>
    </div>
  );
}

// ─── Field wrapper ────────────────────────────────────────────────────────────

function Field({
  id,
  label,
  hint,
  required,
  group,
  className = "",
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  required?: boolean;
  /** Labels a group of controls (aria-labelledby) instead of a single input. */
  group?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const labelStyle = { color: "var(--l-ink)" };
  return (
    <div className={`l-demo-cell flex flex-col ${className}`}>
      <div className="flex items-baseline justify-between gap-4">
        {group ? (
          <p id={`${id}-label`} className="t-xs" style={labelStyle}>
            {label}
          </p>
        ) : (
          <label htmlFor={id} className="t-xs" style={labelStyle}>
            {label}
          </label>
        )}
        {required && <span className="t-xs t-faint">Required</span>}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="t-s t-faint mt-1">
          {hint}
        </p>
      )}
      <div className="mt-3">{children}</div>
    </div>
  );
}
