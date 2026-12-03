"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { api, type PersonaProfile } from "@/lib/api";
import { ROUTES } from "@/lib/routes";

type TextField = "persona_summary" | "niche" | "target_audience" | "voice_tone" | "positioning";

const TEXTAREA = "l-field !h-auto !py-3 resize-none leading-relaxed";

/** One item per non-empty line. */
function toList(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

/**
 * Last onboarding step: the persona Ittera drafted from the user's posts, editable
 * field by field, with a live summary card. Must render inside `.landing`.
 */
export function PersonaResults({ persona, onConfirm }: { persona: PersonaProfile; onConfirm: () => void }) {
  const [fields, setFields] = useState<Record<TextField, string>>({
    persona_summary: persona.persona_summary ?? "",
    niche: persona.niche ?? "",
    target_audience: persona.target_audience ?? "",
    voice_tone: persona.voice_tone ?? "",
    positioning: persona.positioning ?? "",
  });
  const [pillarsText, setPillarsText] = useState((persona.content_pillars ?? []).join("\n"));
  const [painText, setPainText] = useState((persona.audience_pain_points ?? []).join("\n"));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pillars = toList(pillarsText);
  const pains = toList(painText);
  const update = (field: TextField) => (e: { target: { value: string } }) =>
    setFields((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSaveAndConfirm = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await api.persona.update({
        persona_summary: fields.persona_summary,
        niche: fields.niche,
        target_audience: fields.target_audience,
        voice_tone: fields.voice_tone,
        positioning: fields.positioning,
        content_pillars: pillars,
        audience_pain_points: pains,
      });
      await api.persona.confirm();
      onConfirm();
    } catch (err: unknown) {
      setError(`We couldn't save your persona. ${getErrorMessage(err)}`);
      setIsSaving(false);
    }
  };

  return (
    <div className="l-grid gap-y-10">
      {/* Heading and live summary */}
      <div className="col-span-12 self-start lg:sticky lg:top-[calc(64px+40px)] lg:col-span-5">
        <h1 className="t-l">Your persona</h1>
        <p className="t-s t-measure mt-6">
          Ittera drafted this from your posts. <strong>Fix anything that sounds off</strong>, then confirm. Every plan
          and draft starts from it.
        </p>

        <div className="l-stage mt-8 max-lg:hidden" aria-hidden="true">
          <div className="l-stage__bar t-xs justify-between">
            <span className="flex items-center gap-3">
              <span className="flex gap-1.5">
                <span className="h-2 w-2 border border-[var(--l-rule)]" />
                <span className="h-2 w-2 border border-[var(--l-rule)]" />
                <span className="h-2 w-2 bg-[var(--l-accent-fill)]" />
              </span>
              <span className="t-faint">Persona card</span>
            </span>
            <span className="t-accent">Live</span>
          </div>
          <dl className="p-4 md:p-5">
            <SummaryRow label="Niche">{fields.niche || "-"}</SummaryRow>
            <SummaryRow label="For">{fields.target_audience || "-"}</SummaryRow>
            <SummaryRow label="Pillars">
              {pillars.length ? (
                <span className="flex flex-wrap gap-1.5">
                  {pillars.slice(0, 6).map((p) => (
                    <span key={p} className="t-xs border border-[var(--l-rule-soft)] px-2 py-1" style={{ color: "var(--l-ink)" }}>
                      {p}
                    </span>
                  ))}
                  {pillars.length > 6 && <span className="t-xs t-faint px-1 py-1">+{pillars.length - 6}</span>}
                </span>
              ) : (
                "-"
              )}
            </SummaryRow>
            <SummaryRow label="Solves" last>
              {pains.length ? `${pains.length} audience pain point${pains.length > 1 ? "s" : ""}` : "-"}
            </SummaryRow>
          </dl>
        </div>
      </div>

      {/* Editable fields */}
      <div className="col-span-12 lg:col-start-7 lg:col-span-6">
        <div className="l-demo-cells sm:grid-cols-2">
          <Field id="persona-summary" label="Summary" hint="Who you are as a creator, in a few lines" className="sm:col-span-2">
            <textarea id="persona-summary" rows={4} value={fields.persona_summary} onChange={update("persona_summary")} aria-describedby="persona-summary-hint" className={TEXTAREA} />
          </Field>

          <Field id="persona-niche" label="Niche" className="sm:col-span-2">
            <input id="persona-niche" type="text" value={fields.niche} onChange={update("niche")} className="l-field" />
          </Field>

          {/* Audiences run long; a two-line box shows them whole. */}
          <Field id="persona-audience" label="Target audience" className="sm:col-span-2">
            <textarea id="persona-audience" rows={2} value={fields.target_audience} onChange={update("target_audience")} className={TEXTAREA} />
          </Field>

          <Field id="persona-voice" label="Voice and tone" hint="How your posts sound" className="sm:col-span-2">
            <textarea id="persona-voice" rows={3} value={fields.voice_tone} onChange={update("voice_tone")} aria-describedby="persona-voice-hint" className={TEXTAREA} />
          </Field>

          <Field id="persona-positioning" label="Positioning" hint="What sets you apart" className="sm:col-span-2">
            <textarea id="persona-positioning" rows={3} value={fields.positioning} onChange={update("positioning")} aria-describedby="persona-positioning-hint" className={TEXTAREA} />
          </Field>

          <Field id="persona-pillars" label="Content pillars" hint="One per line" count={pillars.length}>
            <textarea id="persona-pillars" rows={5} value={pillarsText} onChange={(e) => setPillarsText(e.target.value)} aria-describedby="persona-pillars-hint" className={TEXTAREA} />
          </Field>

          <Field id="persona-pains" label="Audience pain points" hint="One per line" count={pains.length}>
            <textarea id="persona-pains" rows={5} value={painText} onChange={(e) => setPainText(e.target.value)} aria-describedby="persona-pains-hint" className={TEXTAREA} />
          </Field>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-3 border-l-[3px] p-4"
            style={{ background: "var(--l-raised)", borderLeftColor: "var(--l-accent-fill)" }}
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 t-accent" aria-hidden="true" />
            <p className="t-s t-s-strong">{error}</p>
          </div>
        )}

        <div className="l-rule-t mt-8 flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="t-xs t-faint max-w-[300px]">
            Used only to plan and draft for you.{" "}
            <Link href={ROUTES.privacyPolicy} target="_blank" className="l-legal-link">
              How we use it
            </Link>
          </p>
          <button type="button" onClick={handleSaveAndConfirm} disabled={isSaving} className="l-btn l-btn--solid">
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Saving...
              </>
            ) : (
              <>
                Confirm and continue
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function SummaryRow({ label, last, children }: { label: string; last?: boolean; children: ReactNode }) {
  return (
    <div className={`grid grid-cols-[72px_1fr] gap-4 py-3 ${last ? "" : "l-rule-b"}`}>
      <dt className="t-xs t-faint pt-[3px]">{label}</dt>
      <dd className="t-s t-s-strong min-w-0 break-words">{children}</dd>
    </div>
  );
}

function Field({
  id,
  label,
  hint,
  count,
  className = "",
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  /** Item count for one-per-line lists. */
  count?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`l-demo-cell flex flex-col ${className}`}>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="t-xs" style={{ color: "var(--l-ink)" }}>
          {label}
        </label>
        {count !== undefined && <span className="t-xs t-accent tabular-nums">{String(count).padStart(2, "0")}</span>}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="t-s t-faint mt-1">
          {hint}
        </p>
      )}
      <div className="mt-3 flex-1">{children}</div>
    </div>
  );
}
