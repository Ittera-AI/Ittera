"use client";

import { useRef } from "react";
import SectionLabel from "@/components/landing/SectionLabel";
import { useLandingScene } from "@/hooks/useLandingScene";
import { gsap, scrubLines } from "@/lib/landing-motion";

/*
 * Three steps, each shown happening in a small product window: platforms wire
 * into Ittera, the audience heatmap fills until the best window lights up, and
 * the week's posts drop into the calendar. On desktop the section pins and a
 * rail tracks the step; elsewhere the steps stack and each builds on its own.
 */

/* ── visuals (end state in markup; the scene builds them) ────────────────── */
const SOURCES = ["LinkedIn", "X / Twitter", "Instagram", "Analytics"];

function ConnectVisual() {
  return (
    <svg viewBox="0 0 560 300" className="h-full w-full" role="img" aria-label="Four platforms wired into Ittera">
      {SOURCES.map((source, i) => {
        const y = 24 + i * 66;
        return (
          <g key={source}>
            <path
              data-wire
              pathLength={1}
              d={`M176 ${y + 22} C 290 ${y + 22}, 290 150, 384 150`}
              fill="none"
              stroke="var(--l-rule)"
              strokeWidth="1.25"
            />
            <rect x="20" y={y} width="156" height="44" fill="var(--l-bg)" stroke="var(--l-rule-soft)" />
            <text x="34" y={y + 27} className="l-svg-text">{source}</text>
            <rect data-sync x="150" y={y + 17} width="10" height="10" fill="var(--l-accent-fill)" />
          </g>
        );
      })}
      <g data-core>
        <rect x="384" y="104" width="156" height="92" fill="var(--l-ink)" />
        <text x="400" y="140" className="l-svg-text" style={{ fill: "var(--l-bg)" }}>Ittera</text>
        <text x="400" y="172" className="l-svg-text l-svg-text--small" style={{ fill: "var(--l-bg)", opacity: 0.75 }}>
          4 sources synced
        </text>
      </g>
    </svg>
  );
}

const HEAT_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HEAT_HOURS = 12; // 06:00 to 17:00
const PEAK = { day: 3, hour: 2 }; // Thu 08:00

function heat(day: number, hour: number) {
  const h = hour + 6;
  const weekday = day < 5 ? 1 : 0.45;
  const morning = Math.exp(-((h - 8) ** 2) / 2.2) * 0.62 * weekday;
  const lunch = Math.exp(-((h - 12.5) ** 2) / 2.5) * 0.32;
  const jitter = (((day * 31 + hour * 17) % 7) / 7) * 0.12;
  return Math.min(0.92, 0.08 + morning + lunch + jitter);
}

function AnalyzeVisual() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-3" role="img" aria-label="Audience heatmap; best window Thursday 8 AM">
      {/* Rows share the window's height, so the grid never spills over the window bar. */}
      <div
        className="grid min-h-0 flex-1 gap-[3px]"
        style={{
          gridTemplateColumns: `34px repeat(${HEAT_HOURS}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${HEAT_DAYS.length}, minmax(14px, 1fr))`,
        }}
      >
        {HEAT_DAYS.map((day, d) => (
          <div key={day} className="contents">
            <span className="t-xs t-faint self-center">{day}</span>
            {Array.from({ length: HEAT_HOURS }).map((_, h) => {
              const isPeak = d === PEAK.day && h === PEAK.hour;
              return (
                <span
                  key={h}
                  data-heat={isPeak ? undefined : ""}
                  data-peak={isPeak ? "" : undefined}
                  className="min-h-[14px]"
                  style={{
                    background: isPeak
                      ? "var(--l-accent-fill)"
                      : `color-mix(in oklab, var(--l-ink) ${Math.round(heat(d, h) * 100)}%, transparent)`,
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="grid t-xs t-faint" style={{ gridTemplateColumns: `34px repeat(4, minmax(0, 1fr))` }}>
        <span />
        <span>06</span>
        <span>09</span>
        <span>12</span>
        <span>15</span>
      </div>
      <p data-callout className="t-xs flex items-center gap-2">
        <span className="inline-block h-2.5 w-2.5 bg-[var(--l-accent-fill)]" /> Best window · Thu 08:00 · 3.2× reach
      </p>
    </div>
  );
}

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const POSTS: { day: number; platform: string; time: string; top?: boolean }[] = [
  { day: 0, platform: "in", time: "08:00" },
  { day: 0, platform: "X", time: "17:30" },
  { day: 1, platform: "IG", time: "11:00" },
  { day: 1, platform: "in", time: "08:30" },
  { day: 2, platform: "X", time: "12:00" },
  { day: 3, platform: "in", time: "08:00", top: true },
  { day: 3, platform: "X", time: "09:15" },
  { day: 3, platform: "IG", time: "18:00" },
  { day: 4, platform: "in", time: "08:00" },
  { day: 4, platform: "X", time: "16:00" },
  { day: 5, platform: "IG", time: "10:30" },
  { day: 6, platform: "X", time: "19:00" },
];

function ExecuteVisual() {
  return (
    <div className="flex h-full flex-col" role="img" aria-label="Twelve posts queued across the week">
      <div className="grid flex-1 grid-cols-7 border-l border-[var(--l-rule-soft)]">
        {WEEK.map((day, d) => (
          <div key={day} className="flex flex-col gap-1.5 border-r border-[var(--l-rule-soft)] p-1.5">
            <span className="t-xs t-faint pb-1">{day}</span>
            {POSTS.filter((post) => post.day === d).map((post) => (
              <span
                key={`${post.platform}-${post.time}`}
                data-chip
                className="flex flex-col gap-0.5 px-1.5 py-1"
                style={
                  post.top
                    ? { background: "var(--l-accent-fill)", color: "var(--l-on-fill)" }
                    : { background: "var(--l-bg)", border: "1px solid var(--l-rule-soft)" }
                }
              >
                <span className="t-xs" style={{ color: "inherit" }}>{post.platform}</span>
                <span className="t-xs" style={{ color: "inherit", opacity: 0.75 }}>{post.time}</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// One outcome, one title, one line per step. The window on the right shows it happening.
const STEPS = [
  {
    num: "01",
    short: "Connect",
    outcome: "< 2 min",
    title: "Connect your platforms",
    description: "LinkedIn, X, Instagram and analytics in one place. Your history syncs right away.",
    window: "connect",
    Visual: ConnectVisual,
  },
  {
    num: "02",
    short: "Analyze",
    outcome: "Thu 8AM",
    title: "Find your best window",
    description: "Ittera learns when your audience shows up and what they respond to.",
    window: "audience",
    Visual: AnalyzeVisual,
  },
  {
    num: "03",
    short: "Execute",
    outcome: "12 posts",
    title: "Ship a ready week",
    description: "Your calendar fills with ready-to-post content. You review and approve.",
    window: "calendar",
    Visual: ExecuteVisual,
  },
] as const;

/* Adds one step's build to a timeline at `at`. */
function buildStep(tl: gsap.core.Timeline, step: Element, at: number) {
  const q = <T extends Element>(sel: string) => Array.from(step.querySelectorAll<T>(sel));
  const wires = q<SVGPathElement>("[data-wire]");
  if (wires.length) {
    gsap.set(wires, { strokeDasharray: 1, strokeDashoffset: 1 });
    tl.to(wires, { strokeDashoffset: 0, duration: 0.5, stagger: 0.1 }, at)
      .from(q("[data-sync]"), { scale: 0, transformOrigin: "50% 50%", duration: 0.15, stagger: 0.1 }, at + 0.3)
      .from(q("[data-core]"), { opacity: 0, x: 24, duration: 0.3 }, at + 0.55);
  }
  const cells = q("[data-heat]");
  if (cells.length) {
    tl.from(cells, { opacity: 0, duration: 0.25, stagger: { each: 0.006, from: "start", grid: "auto" } }, at)
      .from(q("[data-peak]"), { opacity: 0, scale: 2.2, duration: 0.2 }, at + 0.65)
      .from(q("[data-callout]"), { opacity: 0, y: 10, duration: 0.2 }, at + 0.75);
  }
  const chips = q("[data-chip]");
  if (chips.length) {
    tl.from(chips, { opacity: 0, y: -16, duration: 0.2, stagger: 0.06 }, at);
  }
}

export default function HowItWorks() {
  const root = useRef<HTMLElement>(null);

  useLandingScene(root, ({ isDesktop }) => {
    scrubLines(root.current?.querySelector("[data-lines]") ?? null);
    const steps = gsap.utils.toArray<HTMLElement>("[data-step]");

    if (!isDesktop) {
      steps.forEach((step) => {
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: step, start: "top 80%", end: "bottom 60%", scrub: 0.8 },
        });
        tl.from(step.querySelector("[data-step-copy]"), { y: 32, opacity: 0, duration: 0.3 }, 0);
        buildStep(tl, step, 0.15);
      });
      return;
    }

    // Pinned: the rail advances, each step crossfades into the same slot and builds.
    gsap.set(steps.slice(1), { opacity: 0, y: 32 });
    gsap.set("[data-node-fill]", { scale: 0 });
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: "[data-pin]", start: "center center", end: "+=260%", pin: true, scrub: 0.8 },
    });
    const nodes = gsap.utils.toArray<HTMLElement>("[data-node-fill]");
    tl.to(nodes[0], { scale: 1, duration: 0.15 }, 0);
    buildStep(tl, steps[0], 0.05);
    steps.slice(1).forEach((step, i) => {
      const at = 1.1 + i * 1.2;
      tl.to(steps[i], { opacity: 0, y: -32, duration: 0.25 }, at)
        .to(step, { opacity: 1, y: 0, duration: 0.25 }, at + 0.1)
        .to("[data-rail]", { scaleX: (i + 1) / 2, duration: 0.35 }, at)
        .to(nodes[i + 1], { scale: 1, duration: 0.15 }, at + 0.3);
      buildStep(tl, step, at + 0.35);
    });
    tl.to({}, { duration: 0.3 });
  });

  return (
    <section id="how-it-works" ref={root} className="relative z-[1]">
      <div data-pin className="l-shell flex flex-col justify-center py-[var(--l-section)] md:py-12">
        <SectionLabel index="04">How it works</SectionLabel>
        <h2 data-lines className="t-l mt-8">From connection to compounding growth</h2>

        {/* Rail (desktop) */}
        <div className="relative mt-8 md:mt-[5vh] max-md:hidden" aria-hidden="true">
          <div className="absolute left-0 right-0 top-[7px] h-px bg-[var(--l-rule-soft)]">
            <div data-rail className="h-px origin-left scale-x-0 bg-[var(--l-ink)]" />
          </div>
          <div className="relative flex justify-between">
            {STEPS.map((step, i) => (
              <div key={step.num} className={`flex flex-col gap-2 ${i === 1 ? "items-center" : i === 2 ? "items-end" : ""}`}>
                <span className="relative block h-[15px] w-[15px] border border-[var(--l-rule)] bg-[var(--l-bg)]">
                  <span data-node-fill className="absolute inset-[2px] block bg-[var(--l-accent-fill)]" />
                </span>
                <span className="t-xs">
                  <span className="t-accent">{step.num}</span> {step.short}
                </span>
              </div>
            ))}
          </div>
        </div>

        <ol className="l-steps w-full mt-10 md:mt-[4vh]">
          {STEPS.map(({ Visual, ...step }) => (
            <li key={step.num} data-step className="l-grid gap-y-6 max-md:pb-14 items-stretch">
              <div data-step-copy className="col-span-12 md:col-span-4 flex flex-col justify-center">
                <p className="t-l leading-none">{step.outcome}</p>
                <p className="t-s t-s-strong mt-5">{step.title}</p>
                <p className="t-s t-measure mt-1">{step.description}</p>
              </div>
              <div className="col-span-12 md:col-start-6 md:col-span-7">
                <div className="l-stage">
                  <div className="l-stage__bar t-xs">
                    <span className="flex gap-1.5" aria-hidden="true">
                      <span className="h-2 w-2 border border-[var(--l-rule)]" />
                      <span className="h-2 w-2 border border-[var(--l-rule)]" />
                      <span className="h-2 w-2 bg-[var(--l-accent-fill)]" />
                    </span>
                    <span className="t-faint">ittera / {step.window}</span>
                  </div>
                  <div className="l-stage__body">
                    <Visual />
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
