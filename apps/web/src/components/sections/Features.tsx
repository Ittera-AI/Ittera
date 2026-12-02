"use client";

import { useRef } from "react";
import SectionLabel from "@/components/landing/SectionLabel";
import { useLandingScene } from "@/hooks/useLandingScene";
import { ScrollTrigger, gsap, scrubLines } from "@/lib/landing-motion";

/* ─── Small product sketches, drawn in the page's own rules ──────────────── */
function CalendarSketch() {
  const days = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
  const filled = [false, true, true, false, true, true, false];
  return (
    <div className="grid grid-cols-7 l-box">
      {days.map((day, i) => (
        <div key={day} className={`flex flex-col items-center gap-2 py-4 ${i ? "border-l border-[var(--l-rule-soft)]" : ""}`}>
          <span className="t-xs t-faint">{day}</span>
          <span
            data-pop={filled[i] ? "" : undefined}
            className="t-xs grid h-7 w-7 place-items-center"
            style={filled[i] ? { background: "var(--l-ink)", color: "var(--l-bg)" } : { border: "1px solid var(--l-rule-soft)" }}
          >
            {i + 10}
          </span>
        </div>
      ))}
    </div>
  );
}

function CoachSketch() {
  const items = [
    { t: "Post Tuesday 8AM", v: 82, d: "3.2× reach" },
    { t: "Use question hooks", v: 67, d: "+67% engage" },
    { t: "Add trending #AI tag now", v: 91, d: "Peaking" },
  ];
  return (
    <div className="l-box divide-y divide-[var(--l-rule-soft)]">
      {items.map((item) => (
        <div key={item.t} className="p-4">
          <div className="flex justify-between gap-4">
            <span className="t-s">{item.t}</span>
            <span className="t-xs t-accent">{item.d}</span>
          </div>
          <div className="mt-3 h-[3px] bg-[var(--l-rule-soft)]">
            <div data-grow="x" className="h-full bg-[var(--l-ink)]" style={{ width: `${item.v}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function RepurposeSketch() {
  return (
    <div className="l-box">
      <div className="flex items-center justify-between gap-4 p-4 border-b border-[var(--l-rule-soft)]">
        <span className="t-s t-s-strong">Thread: AI productivity tips</span>
        <span className="t-xs t-accent">→ 4 formats</span>
      </div>
      {["LinkedIn post", "Instagram caption", "Newsletter snippet"].map((format, i) => (
        <div key={format} data-slide className="flex items-center gap-4 px-4 py-3">
          <span className="t-xs t-faint">0{i + 1}</span>
          <span className="t-s">{format}</span>
        </div>
      ))}
    </div>
  );
}

function AnalyticsSketch() {
  const bars = [45, 62, 38, 88, 55, 72, 91];
  return (
    <div className="l-box p-4">
      <div className="flex h-28 items-end gap-2">
        {bars.map((height, i) => (
          <div
            key={i}
            data-grow="y"
            className="flex-1"
            style={{ height: `${height}%`, background: i === bars.length - 1 ? "var(--l-accent-fill)" : "var(--l-ink)", opacity: i === bars.length - 1 ? 1 : 0.85 }}
          />
        ))}
      </div>
      <div className="mt-3 flex justify-between t-xs t-faint">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}
      </div>
    </div>
  );
}

function PublisherSketch() {
  const rows = [
    { name: "LinkedIn", status: "Scheduled" },
    { name: "X / Twitter", status: "Scheduled" },
    { name: "Instagram", status: "Draft" },
    { name: "TikTok", status: "Queued" },
  ];
  return (
    <div className="l-box divide-y divide-[var(--l-rule-soft)]">
      {rows.map((row) => (
        <div key={row.name} className="flex items-center justify-between px-4 py-3">
          <span className="t-s">{row.name}</span>
          <span data-pop className={`t-xs ${row.status === "Draft" ? "t-faint" : "t-accent"}`}>{row.status}</span>
        </div>
      ))}
    </div>
  );
}

const FEATURES = [
  {
    title: "Smart content calendar",
    description: "Drag-and-drop planning with AI-suggested windows from your audience's peak hours.",
    Sketch: CalendarSketch,
  },
  {
    title: "AI engagement coach",
    description: "Live coaching on hook, angle and timing, tuned to your audience.",
    Sketch: CoachSketch,
  },
  {
    title: "Content repurposing engine",
    description: "One tweet becomes a LinkedIn post, newsletter section and Instagram caption.",
    Sketch: RepurposeSketch,
  },
  {
    title: "Analytics hub",
    description: "Every platform in one view. See what drives growth and double down.",
    Sketch: AnalyticsSketch,
  },
  {
    title: "Multi-platform publisher",
    description: "Schedule LinkedIn, X, Instagram and TikTok from one queue.",
    Sketch: PublisherSketch,
  },
];

export default function Features() {
  const root = useRef<HTMLElement>(null);

  useLandingScene(root, ({ isDesktop }) => {
    scrubLines(root.current?.querySelector("[data-lines]") ?? null);

    const pin = root.current?.querySelector<HTMLElement>("[data-pin]");
    const track = root.current?.querySelector<HTMLElement>("[data-track]");
    if (!pin || !track) return;

    // Each sketch builds itself as its panel comes into view.
    const panels = gsap.utils.toArray<HTMLElement>("[data-panel]");
    const buildSketch = (panel: HTMLElement, scrollTrigger: ScrollTrigger.Vars) => {
      const tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { ...scrollTrigger, scrub: 0.6 } });
      const q = (sel: string) => panel.querySelectorAll<HTMLElement>(sel);
      if (q('[data-grow="y"]').length) tl.from(q('[data-grow="y"]'), { scaleY: 0, transformOrigin: "50% 100%", stagger: 0.1 }, 0);
      if (q('[data-grow="x"]').length) tl.from(q('[data-grow="x"]'), { scaleX: 0, transformOrigin: "0% 50%", stagger: 0.15 }, 0);
      if (q("[data-pop]").length) tl.from(q("[data-pop]"), { scale: 0.3, opacity: 0, stagger: 0.1 }, 0);
      if (q("[data-slide]").length) tl.from(q("[data-slide]"), { xPercent: -14, opacity: 0, stagger: 0.12 }, 0);
    };

    if (isDesktop) {
      // Vertical scroll drives the panels sideways while the strip is pinned.
      const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
      const move = gsap.to(track, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: pin,
          start: "top top",
          end: () => `+=${distance()}`,
          pin: true,
          scrub: 0.9,
          invalidateOnRefresh: true,
        },
      });
      gsap.to("[data-progress]", {
        scaleX: 1,
        ease: "none",
        scrollTrigger: { trigger: pin, start: "top top", end: () => `+=${distance()}`, scrub: true },
      });
      panels.forEach((panel, i) =>
        buildSketch(
          panel,
          // The first panel is already on screen when the strip pins, so it builds on the way in.
          i === 0
            ? { trigger: pin, start: "top 75%", end: "top 15%" }
            : { trigger: panel, containerAnimation: move, start: "left 85%", end: "left 40%" },
        ),
      );
    } else {
      panels.forEach((panel) => {
        buildSketch(panel, { trigger: panel, start: "top 75%", end: "top 25%" });
        gsap.from(panel, {
          y: 48,
          opacity: 0,
          ease: "none",
          scrollTrigger: { trigger: panel, start: "top 92%", end: "top 60%", scrub: 0.8 },
        });
      });
    }
  });

  return (
    <section id="features" ref={root} className="relative z-[1] pt-[var(--l-section)]">
      <div className="l-shell">
        <SectionLabel index="03">Features</SectionLabel>
        <div className="l-grid mt-10 gap-y-8 items-end">
          <h2 data-lines className="t-l col-span-12 md:col-span-8">Every tool you need. Nothing you don&apos;t.</h2>
          <p className="t-s col-span-12 md:col-start-10 md:col-span-3 md:text-right">
            Five features, one platform. Built for results, not dashboards.
          </p>
        </div>
      </div>

      <div data-pin className="l-hwrap mt-8 md:mt-0 md:flex md:h-screen md:flex-col md:justify-center overflow-hidden">
        <div data-track className="flex flex-col md:flex-row md:w-max md:pl-[var(--l-gutter)] md:pr-[12vw]">
          {FEATURES.map(({ title, description, Sketch }, i) => (
            <article
              key={title}
              data-panel
              className="l-panel max-md:!w-full max-md:border-x-0 max-md:border-t max-md:border-[var(--l-rule-soft)] px-[var(--l-gutter)] md:px-8 py-8 md:py-4 md:min-h-[64vh] flex flex-col"
            >
              <p className="t-xs">
                <span className="t-accent">{String(i + 1).padStart(2, "0")}</span> / 05
              </p>
              <h3 className="t-l mt-8">{title}</h3>
              <p className="t-s t-measure mt-6">{description}</p>
              <div className="mt-10 md:mt-auto pt-6">
                <Sketch />
              </div>
            </article>
          ))}
        </div>
        <div className="l-shell mt-10 max-md:hidden">
          <div className="h-px bg-[var(--l-rule-soft)]">
            <div data-progress className="h-px origin-left scale-x-0 bg-[var(--l-ink)]" />
          </div>
        </div>
      </div>
    </section>
  );
}
