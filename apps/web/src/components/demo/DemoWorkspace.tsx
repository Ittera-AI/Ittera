"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Copy, Loader2, Plus, X } from "lucide-react";
import {
  CHANNELS,
  DAYS,
  DRAFTS,
  LEARN,
  PLAN,
  QUEUE,
  REPURPOSE,
  SCENARIOS,
  STEPS,
  SYNC,
  repurposeOutputs,
  type ChannelId,
  type ScenarioId,
  type StepId,
} from "./demo-data";

/*
 * The /demo workspace: six steps of one week in Ittera, each with a single
 * thing to do. Built on the landing tokens (.landing) so it matches the site
 * in both themes. All data is sample data and nothing leaves the browser.
 */

type PanelProps = { channel: ChannelId; scenario: ScenarioId; onDone: () => void };

const EASE = [0.23, 1, 0.32, 1] as const;
const pad = (n: number) => String(n).padStart(2, "0");
const channelLabel = (id: ChannelId) => CHANNELS.find((c) => c.id === id)!.label;

/* ── small parts ─────────────────────────────────────────────────────────── */

function Meter({ value, accent }: { value: number; accent?: boolean }) {
  return (
    <div className="h-[3px] w-full bg-[var(--l-rule-soft)]">
      <motion.div
        className="h-full origin-left"
        style={{ background: accent ? "var(--l-accent-fill)" : "var(--l-ink)" }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: value / 100 }}
        transition={{ duration: 0.9, ease: EASE }}
      />
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };
  return (
    <button type="button" onClick={copy} className="l-btn l-btn--sm">
      {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function useTimer() {
  const ids = useRef<number[]>([]);
  useEffect(() => () => ids.current.forEach((id) => window.clearTimeout(id)), []);
  return useCallback((fn: () => void, ms: number) => {
    ids.current.push(window.setTimeout(fn, ms));
  }, []);
}

/* ── 01 Sync ─────────────────────────────────────────────────────────────── */

function SyncPanel({ channel, onDone }: PanelProps) {
  const data = SYNC[channel];
  const [state, setState] = useState<"idle" | "syncing" | "done">("idle");
  const later = useTimer();


  const run = () => {
    if (state === "syncing") return;
    setState("syncing");
    later(() => {
      setState("done");
      onDone();
    }, 1300);
  };

  return (
    <div className="l-demo-cells md:grid-cols-2">
      <div className="l-demo-cell">
        <div className="flex items-center justify-between gap-4">
          <p className="t-xs">{channelLabel(channel)} history</p>
          <button type="button" onClick={run} disabled={state === "syncing"} className="l-btn l-btn--solid l-btn--sm">
            {state === "syncing" ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
            {state === "idle" ? `Sync ${channelLabel(channel)}` : state === "syncing" ? "Syncing" : "Sync again"}
          </button>
        </div>
        <ul className="mt-6 flex flex-col gap-5">
          {data.rows.map((row) => (
            <li key={row.label}>
              <div className="mb-2 flex justify-between t-xs">
                <span>{row.label}</span>
                <span className="t-faint">{state === "idle" ? "--" : `${row.value}%`}</span>
              </div>
              <Meter value={state === "idle" ? 0 : row.value} />
            </li>
          ))}
        </ul>
      </div>
      <div className="l-demo-cell" aria-live="polite">
        <p className="t-xs">What Ittera found</p>
        {state === "done" ? (
          <ul className="mt-4">
            {data.insights.map((item, i) => (
              <motion.li
                key={item.label}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: i * 0.08, ease: EASE }}
                className="l-rule-t flex items-baseline justify-between gap-4 py-3"
              >
                <span className="t-xs t-faint">{item.label}</span>
                <span className="t-s t-s-strong text-right">{item.value}</span>
              </motion.li>
            ))}
          </ul>
        ) : (
          <p className="t-s t-faint mt-4">{state === "syncing" ? "Reading your posts…" : "Sync to see your peak hour, best angle and next move."}</p>
        )}
      </div>
    </div>
  );
}

/* ── 02 Score ────────────────────────────────────────────────────────────── */

type ScoreResult = { score: number; improved: boolean; metrics: { label: string; value: number }[] };

function ScorePanel({ channel, scenario, onDone }: PanelProps) {
  const d = DRAFTS[scenario];
  const [text, setText] = useState(d.draft);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScoreResult | null>(null);
  const later = useTimer();


  const run = () => {
    if (!text.trim() || loading) return;
    setLoading(true);
    setResult(null);
    later(() => {
      const improved = text.trim().startsWith(d.better);
      const boost = channel === "linkedin" ? 2 : channel === "x" ? 1 : 0;
      setResult({
        improved,
        score: (improved ? 92 : 80) + boost,
        metrics: [
          { label: "Hook", value: (improved ? 94 : 72) + boost },
          { label: "Clarity", value: improved ? 92 : 88 },
          { label: "Reply potential", value: (improved ? 89 : 79) + boost },
        ],
      });
      setLoading(false);
      onDone();
    }, 800);
  };

  const applyBetterLine = () => {
    const rest = text.replace(/^[^.!?]*[.!?]\s*/, "");
    setText(`${d.better} ${rest}`.trim());
    setResult(null);
  };

  return (
    <div className="l-demo-cells md:grid-cols-[1.1fr_0.9fr]">
      <div className="l-demo-cell flex flex-col">
        <label htmlFor="demo-draft" className="t-xs">Draft for {channelLabel(channel)}</label>
        <textarea
          id="demo-draft"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setResult(null);
          }}
          className="l-field !h-auto mt-3 min-h-[168px] flex-1 resize-none py-3 leading-relaxed"
        />
        <div className="mt-3 flex items-center justify-between gap-4">
          <span className="t-xs t-faint">{text.length} characters</span>
          <button type="button" onClick={run} disabled={loading || !text.trim()} className="l-btn l-btn--solid l-btn--sm">
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
            {loading ? "Scoring" : "Score draft"}
          </button>
        </div>
      </div>

      <div className="l-demo-cell" aria-live="polite">
        <div className="flex items-end gap-3">
          <span className="t-xl leading-none tabular-nums">{result ? result.score : "--"}</span>
          <span className="t-xs pb-2">/ 100</span>
        </div>
        <ul className="mt-6 flex flex-col gap-4">
          {(result?.metrics ?? [
            { label: "Hook", value: 0 },
            { label: "Clarity", value: 0 },
            { label: "Reply potential", value: 0 },
          ]).map((m) => (
            <li key={m.label}>
              <div className="mb-2 flex justify-between t-xs">
                <span>{m.label}</span>
                <span className="t-faint">{m.value || "--"}</span>
              </div>
              <Meter value={m.value} accent={m.label === "Hook" && Boolean(result?.improved)} />
            </li>
          ))}
        </ul>
        {result && (
          <div className="mt-6 l-raised p-4">
            <p className="t-s t-s-strong">{result.improved ? "Sharper hook. Ready to schedule." : d.verdict}</p>
            {!result.improved && (
              <>
                <p className="t-s mt-2">Try opening with: &ldquo;{d.better}&rdquo;</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={applyBetterLine} className="l-btn l-btn--solid l-btn--sm">
                    Use this line
                  </button>
                  <CopyButton text={d.better} />
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── 03 Plan ─────────────────────────────────────────────────────────────── */

type PlanEvent = { id: number; day: number; title: string };
const seed = (s: ScenarioId): PlanEvent[] => PLAN[s].seed.map((e, i) => ({ ...e, id: i }));

function PlanPanel({ scenario, onDone }: PanelProps) {
  const plan = PLAN[scenario];
  const nextId = useRef(100);
  const [events, setEvents] = useState<PlanEvent[]>(() => seed(scenario));
  const [adding, setAdding] = useState<number | null>(null);
  const [title, setTitle] = useState("");


  const add = (day: number) => {
    if (title.trim()) {
      setEvents((cur) => [...cur, { id: nextId.current++, day, title: title.trim() }]);
      onDone();
    }
    setAdding(null);
    setTitle("");
  };

  const fillGaps = () => {
    const empty = DAYS.map((_, d) => d).filter((d) => !events.some((e) => e.day === d));
    setEvents((cur) => [
      ...cur,
      ...empty.map((day, i) => ({ id: nextId.current++, day, title: plan.fill[i % plan.fill.length] })),
    ]);
    onDone();
  };

  const emptyDays = DAYS.filter((_, d) => !events.some((e) => e.day === d)).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <p className="t-xs">
          {events.length} posts planned · best slot <span className="t-accent">{plan.bestLabel}</span>
        </p>
        <button type="button" onClick={fillGaps} disabled={emptyDays === 0} className="l-btn l-btn--solid l-btn--sm">
          {emptyDays === 0 ? "Week is full" : `Fill ${emptyDays} empty day${emptyDays > 1 ? "s" : ""}`}
        </button>
      </div>
      <div className="overflow-x-auto">
        <div className="l-demo-week">
          {DAYS.map((day, d) => {
            const best = d === plan.bestDay;
            return (
              <div key={day} className={`l-demo-day ${best ? "is-best" : ""}`}>
                <p className="t-xs flex justify-between">
                  <span>{day}</span>
                  {best && <span className="t-accent">Best</span>}
                </p>
                <ul className="mt-3 flex flex-col gap-1.5">
                  <AnimatePresence initial={false}>
                    {events
                      .filter((e) => e.day === d)
                      .map((e) => (
                        <motion.li
                          key={e.id}
                          layout
                          initial={{ opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          transition={{ duration: 0.25, ease: EASE }}
                          className="l-demo-event"
                        >
                          <span className="t-xs" style={{ color: "inherit" }}>{e.title}</span>
                          <button
                            type="button"
                            aria-label={`Remove ${e.title} from ${day}`}
                            onClick={() => setEvents((cur) => cur.filter((x) => x.id !== e.id))}
                            className="opacity-60 hover:opacity-100"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </motion.li>
                      ))}
                  </AnimatePresence>
                </ul>
                {adding === d ? (
                  <input
                    autoFocus
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    onBlur={() => add(d)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") add(d);
                      if (e.key === "Escape") {
                        setAdding(null);
                        setTitle("");
                      }
                    }}
                    placeholder="Post title"
                    aria-label={`New post for ${day}`}
                    className="l-field !h-8 mt-1.5 !px-2 text-[12px]"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setAdding(d);
                      setTitle("");
                    }}
                    className="l-demo-add mt-1.5"
                    aria-label={`Add a post on ${day}`}
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ── 04 Repurpose ────────────────────────────────────────────────────────── */

function RepurposePanel({ scenario, onDone }: PanelProps) {
  const outputs = repurposeOutputs(scenario);
  const [made, setMade] = useState(0);
  const [active, setActive] = useState(0);
  const [running, setRunning] = useState(false);
  const later = useTimer();


  const run = () => {
    if (running) return;
    setRunning(true);
    setMade(0);
    outputs.forEach((_, i) =>
      later(() => {
        setMade(i + 1);
        if (i === outputs.length - 1) {
          setRunning(false);
          onDone();
        }
      }, 320 * (i + 1)),
    );
  };

  return (
    <div className="l-demo-cells md:grid-cols-[0.8fr_1.2fr]">
      <div className="l-demo-cell flex flex-col">
        <p className="t-xs">Source post</p>
        <p className="t-s t-s-strong mt-4">&ldquo;{REPURPOSE[scenario].source}&rdquo;</p>
        <button type="button" onClick={run} disabled={running} className="l-btn l-btn--solid l-btn--sm mt-6 self-start">
          {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
          {made === outputs.length ? "Repurpose again" : running ? "Repurposing" : "Repurpose"}
        </button>
      </div>
      <div className="l-demo-cell" aria-live="polite">
        <div role="tablist" aria-label="Formats" className="grid grid-cols-2 gap-px bg-[var(--l-rule-soft)] sm:grid-cols-4">
          {outputs.map((o, i) => {
            const ready = i < made;
            return (
              <button
                key={o.format}
                type="button"
                role="tab"
                aria-selected={active === i}
                disabled={!ready}
                onClick={() => setActive(i)}
                className="l-demo-tab"
                data-active={ready && active === i}
              >
                <span className="t-xs" style={{ color: "inherit" }}>{o.format}</span>
                <span className="t-xs" style={{ color: "inherit", opacity: 0.7 }}>{ready ? "Ready" : "--"}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-4 min-h-[120px]">
          {made > 0 ? (
            <motion.div key={`${active}-${made > active}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE }}>
              <p className="t-s t-s-strong">{outputs[Math.min(active, made - 1)].format}</p>
              <p className="t-s mt-2">{outputs[Math.min(active, made - 1)].text}</p>
              <div className="mt-4">
                <CopyButton text={outputs[Math.min(active, made - 1)].text} />
              </div>
            </motion.div>
          ) : (
            <p className="t-s t-faint">Repurpose to turn the source post into four formats.</p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── 05 Publish ──────────────────────────────────────────────────────────── */

function PublishPanel({ scenario, onDone }: PanelProps) {
  const [items, setItems] = useState(() => QUEUE[scenario].map((q) => ({ ...q })));

  const scheduled = items.filter((i) => i.ready).length;
  const allDone = scheduled === items.length;
  useEffect(() => {
    if (allDone) onDone();
  }, [allDone, onDone]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <p className="t-xs">
          {scheduled} / {items.length} scheduled
        </p>
        <button
          type="button"
          onClick={() => setItems((cur) => cur.map((i) => ({ ...i, ready: true })))}
          disabled={allDone}
          className="l-btn l-btn--solid l-btn--sm"
        >
          {allDone ? "All scheduled" : "Approve all"}
        </button>
      </div>
      <Meter value={(scheduled / items.length) * 100} accent />
      <ul className="mt-4">
        {items.map((item, i) => (
          <li key={item.label} className="l-rule-t grid grid-cols-[1fr_auto] items-center gap-4 py-4 md:grid-cols-[1fr_160px_150px]">
            <span className="t-s t-s-strong">{item.label}</span>
            <span className="t-xs t-faint max-md:hidden">{item.when}</span>
            {item.ready ? (
              <span className="t-xs flex items-center justify-end gap-2">
                <span className="inline-block h-2.5 w-2.5 bg-[var(--l-accent-fill)]" /> Scheduled
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setItems((cur) => cur.map((x, j) => (j === i ? { ...x, ready: true } : x)))}
                className="l-btn l-btn--sm justify-self-end"
              >
                Approve
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── 06 Learn ────────────────────────────────────────────────────────────── */

function LearnPanel({ channel, onDone }: PanelProps) {
  const bars = LEARN[channel];
  const peak = bars.indexOf(Math.max(...bars));
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? peak;
  const total = bars.reduce((a, b) => a + b, 0);

  useEffect(() => onDone(), [onDone]);

  return (
    <div className="l-demo-cells md:grid-cols-[0.7fr_1.3fr]">
      <div className="l-demo-cell flex flex-col gap-6">
        {[
          { label: "Reach this week", value: `${total}K` },
          { label: "Best day", value: DAYS[peak] },
          { label: "Do next", value: `Post more on ${DAYS[peak]}` },
        ].map((m) => (
          <div key={m.label}>
            <p className="t-xs t-faint">{m.label}</p>
            <p className="t-s t-s-strong mt-1">{m.value}</p>
          </div>
        ))}
      </div>
      <div className="l-demo-cell">
        <p className="t-xs" aria-live="polite">
          {DAYS[shown]} · <span className="t-accent">{bars[shown]}K reach</span>
        </p>
        <div className="mt-6 flex h-56 items-end gap-2" onMouseLeave={() => setHover(null)}>
          {bars.map((v, i) => (
            <button
              key={DAYS[i]}
              type="button"
              aria-label={`${DAYS[i]}: ${v}K reach`}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className="relative flex h-full flex-1 items-end"
            >
              <motion.span
                className="block w-full origin-bottom"
                style={{ height: `${v}%`, background: i === shown ? "var(--l-accent-fill)" : "var(--l-ink)" }}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.6, delay: i * 0.05, ease: EASE }}
              />
            </button>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          {DAYS.map((d) => (
            <span key={d} className="t-xs t-faint flex-1 text-center">{d}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

const PANELS: Record<StepId, (props: PanelProps) => JSX.Element> = {
  sync: SyncPanel,
  score: ScorePanel,
  plan: PlanPanel,
  repurpose: RepurposePanel,
  publish: PublishPanel,
  learn: LearnPanel,
};

/* ── workspace ───────────────────────────────────────────────────────────── */

export default function DemoWorkspace() {
  const [step, setStep] = useState<StepId>("sync");
  const [channel, setChannel] = useState<ChannelId>("linkedin");
  const [scenario, setScenario] = useState<ScenarioId>("authority");
  const [done, setDone] = useState<StepId[]>([]);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const index = STEPS.findIndex((s) => s.id === step);
  const current = STEPS[index];
  const Panel = PANELS[step];
  const onDone = useCallback(() => setDone((d) => (d.includes(step) ? d : [...d, step])), [step]);
  const finished = done.length === STEPS.length;

  const go = (to: number) => {
    const next = Math.max(0, Math.min(STEPS.length - 1, to));
    setStep(STEPS[next].id);
    return next;
  };

  const onRailKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const keys: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    if (e.key in keys) {
      e.preventDefault();
      tabs.current[go(index + keys[e.key])]?.focus();
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="l-shell">
        {/* Scenario */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pb-5">
          <p className="t-xs">Scenario</p>
          <div className="flex flex-wrap gap-px bg-[var(--l-rule-soft)] border border-[var(--l-rule-soft)]" role="group" aria-label="Scenario">
            {SCENARIOS.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={scenario === s.id}
                onClick={() => setScenario(s.id)}
                className="l-demo-seg"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="l-demo">
          {/* Window bar */}
          <div className="l-stage__bar t-xs justify-between">
            <span className="flex items-center gap-3">
              <span className="flex gap-1.5" aria-hidden="true">
                <span className="h-2 w-2 border border-[var(--l-rule)]" />
                <span className="h-2 w-2 border border-[var(--l-rule)]" />
                <span className="h-2 w-2 bg-[var(--l-accent-fill)]" />
              </span>
              <span className="t-faint max-sm:hidden">app.ittera.ai / {current.id}</span>
            </span>
            <span className="flex items-center gap-4">
              <label className="flex items-center gap-2">
                <span className="t-faint max-sm:hidden">Channel</span>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as ChannelId)}
                  className="l-field !h-7 !w-auto !px-2 t-xs"
                  aria-label="Channel"
                >
                  {CHANNELS.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </label>
              <span className="t-faint">{done.length}/6 done</span>
            </span>
          </div>

          <div className="grid md:grid-cols-[220px_minmax(0,1fr)]">
            {/* Step rail */}
            <div
              role="tablist"
              aria-label="Demo steps"
              aria-orientation="vertical"
              onKeyDown={onRailKey}
              className="l-demo-rail"
            >
              {STEPS.map((s, i) => {
                const active = s.id === step;
                const isDone = done.includes(s.id);
                return (
                  <button
                    key={s.id}
                    ref={(el) => {
                      tabs.current[i] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`demo-tab-${s.id}`}
                    aria-selected={active}
                    aria-controls="demo-panel"
                    tabIndex={active ? 0 : -1}
                    onClick={() => setStep(s.id)}
                    className="l-demo-step"
                  >
                    <span className="t-xs t-accent">{pad(i + 1)}</span>
                    <span className="t-s flex-1" style={{ color: "inherit" }}>{s.label}</span>
                    <span className={`l-demo-check ${isDone ? "is-done" : ""}`} aria-label={isDone ? "done" : undefined}>
                      {isDone && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Step */}
            <div id="demo-panel" role="tabpanel" aria-labelledby={`demo-tab-${step}`} className="min-w-0 p-4 md:p-8">
              <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
                <div>
                  <p className="t-xs">Step {pad(index + 1)} / 06</p>
                  <h2 className="t-l mt-3">{current.label}</h2>
                </div>
                <p className="t-s md:text-right">{current.caption}</p>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={step}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease: EASE }}
                >
                  {/* Keyed so a new scenario or channel starts the step fresh. */}
                  <Panel key={`${scenario}-${channel}`} channel={channel} scenario={scenario} onDone={onDone} />
                </motion.div>
              </AnimatePresence>

              <div className="mt-8 flex items-center justify-between gap-4 l-rule-t pt-5">
                <button type="button" onClick={() => go(index - 1)} disabled={index === 0} className="l-btn l-btn--sm">
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back
                </button>
                {index < STEPS.length - 1 ? (
                  <button type="button" onClick={() => go(index + 1)} className="l-btn l-btn--solid l-btn--sm">
                    Next: {STEPS[index + 1].label} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  <Link href="/#waitlist" className="l-btn l-btn--solid l-btn--sm">
                    Claim your spot <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
          </div>

          {finished && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
              className="l-demo-finish"
            >
              <p className="t-s t-s-strong" style={{ color: "inherit" }}>You just ran a week in Ittera.</p>
              <Link href="/#waitlist" className="l-btn l-btn--sm" style={{ borderColor: "currentColor", color: "inherit" }}>
                Claim your spot <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </motion.div>
          )}
        </div>
      </div>
    </MotionConfig>
  );
}
