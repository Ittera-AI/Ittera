"use client";

import { useRef } from "react";
import SectionLabel from "@/components/landing/SectionLabel";
import { useLandingScene } from "@/hooks/useLandingScene";
import { gsap, scrubLines } from "@/lib/landing-motion";

const STEPS = [
  {
    num: "01",
    title: "Connect your platforms",
    description: "Link LinkedIn, X, Instagram and analytics in under two minutes. Your history syncs immediately.",
    chips: ["1-click auth", "Historical sync", "Cross-platform view"],
    statLabel: "Setup time",
    statValue: "< 2 min",
  },
  {
    num: "02",
    title: "AI analyzes your audience",
    description: "The engine maps engagement patterns, peak windows and the formats your audience responds to.",
    chips: ["Peak windows", "Format scoring", "Audience signals"],
    statLabel: "Best window",
    statValue: "Thu 8AM",
  },
  {
    num: "03",
    title: "Execute with confidence",
    description: "Your calendar fills with recommendations. Review, adjust and publish while the strategy compounds.",
    chips: ["Ready-to-post plan", "Approval flow", "Autopilot rhythm"],
    statLabel: "Content queued",
    statValue: "12",
  },
] as const;

export default function HowItWorks() {
  const root = useRef<HTMLElement>(null);

  useLandingScene(root, ({ isDesktop }) => {
    scrubLines(root.current?.querySelector("[data-lines]") ?? null);
    if (!isDesktop) {
      gsap.utils.toArray<HTMLElement>("[data-step]").forEach((step) => {
        gsap.from(step, {
          y: 40,
          opacity: 0,
          ease: "none",
          scrollTrigger: { trigger: step, start: "top 92%", end: "top 62%", scrub: 0.8 },
        });
      });
      return;
    }

    // Pinned: scrolling walks through the three steps; the counter and stat roll with it
    // while each step replaces the previous one in the same slot.
    const steps = gsap.utils.toArray<HTMLElement>("[data-step]");
    gsap.set(steps.slice(1), { opacity: 0, y: 40 });
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: "[data-pin]",
        start: "top top",
        end: "+=220%",
        pin: true,
        scrub: 0.8,
      },
    });
    tl.to("[data-progress]", { scaleX: 1, duration: 2 }, 0);
    steps.slice(1).forEach((step, i) => {
      const at = i + 0.5;
      tl.to(steps[i], { opacity: 0, y: -40, duration: 0.3 }, at)
        .to(step, { opacity: 1, y: 0, duration: 0.3 }, at + 0.05)
        .to("[data-digits]", { yPercent: -(100 / STEPS.length) * (i + 1), duration: 0.3 }, at)
        .to("[data-stat-roll]", { yPercent: -(100 / STEPS.length) * (i + 1), duration: 0.3 }, at);
    });
  });

  return (
    <section id="how-it-works" ref={root} className="relative z-[1]">
      <div data-pin className="l-shell flex min-h-screen flex-col justify-center py-[var(--l-section)] md:py-24">
        <SectionLabel index="04">How it works</SectionLabel>
        <h2 data-lines className="t-l mt-10">From connection to compounding growth</h2>

        <div className="l-grid mt-[7vh] gap-y-12">
          <div className="col-span-12 md:col-span-5 max-md:hidden">
            <div className="flex items-end gap-4">
              <div className="h-[0.84em] overflow-hidden t-xl" aria-hidden="true">
                <div data-digits className="flex flex-col">
                  {STEPS.map((step) => (
                    <span key={step.num} className="block h-[0.84em]">{step.num}</span>
                  ))}
                </div>
              </div>
              <span className="t-xs pb-3">/ 03</span>
            </div>
            <div className="mt-8 h-px w-full max-w-sm bg-[var(--l-rule-soft)]">
              <div data-progress className="h-px origin-left scale-x-0 bg-[var(--l-ink)]" />
            </div>
            <div className="mt-8 h-[18px] overflow-hidden" aria-hidden="true">
              <div data-stat-roll className="flex flex-col">
                {STEPS.map((step) => (
                  <p key={step.num} className="t-xs h-[18px]">
                    {step.statLabel} <span className="t-accent">— {step.statValue}</span>
                  </p>
                ))}
              </div>
            </div>
          </div>

          <ol className="l-steps col-span-12 md:col-start-7 md:col-span-6">
            {STEPS.map((step) => (
              <li key={step.num} data-step className="l-rule-t py-8">
                <div className="flex gap-6">
                  <span className="t-xs t-accent pt-[3px]">{step.num}</span>
                  <div>
                    <p className="t-s t-s-strong">{step.title}</p>
                    <p className="t-s t-measure mt-2">{step.description}</p>
                    <ul className="mt-5 flex flex-wrap gap-2">
                      {step.chips.map((chip) => (
                        <li key={chip} className="t-xs border border-[var(--l-rule-soft)] px-2 py-1">{chip}</li>
                      ))}
                    </ul>
                    <p className="t-xs mt-5 md:hidden">
                      {step.statLabel} <span className="t-accent">— {step.statValue}</span>
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
