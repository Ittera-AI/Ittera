"use client";

import { useRef } from "react";
import SectionLabel from "@/components/landing/SectionLabel";
import { useLandingScene } from "@/hooks/useLandingScene";
import { gsap, scrubExit, scrubLines } from "@/lib/landing-motion";

const ITEMS = [
  { label: "Workflow", before: "5+ disconnected tools", after: "One AI strategy engine", impact: "5 to 1" },
  { label: "Analytics", before: "Manual analysis per platform", after: "Live performance insights", impact: "Live signal" },
  { label: "Timing", before: "Guessing when to post", after: "Predicted windows per platform", impact: "Window found" },
  { label: "Repurposing", before: "Hours reformatting each post", after: "Instant repurposing, 10+ formats", impact: "10+ outputs" },
  { label: "Trends", before: "Chasing trends after they peak", after: "Trend Radar surfaces them 48h early", impact: "48h lead" },
  { label: "ROI", before: "No clear return on content", after: "Attribution from content to growth", impact: "Prove impact" },
];

const STATS = [
  { value: "10+", label: "hours saved weekly" },
  { value: "5 → 1", label: "tools collapsed" },
  { value: "3×", label: "faster publishing" },
  { value: "48h", label: "earlier on trends" },
];

export default function Transformation() {
  const root = useRef<HTMLElement>(null);

  useLandingScene(root, () => {
    scrubLines(root.current?.querySelector("[data-lines]") ?? null);

    gsap.utils.toArray<HTMLElement>("[data-row]").forEach((row) => {
      const range = { trigger: row, start: "top 90%", end: "top 55%", scrub: 0.8 };
      gsap.from(row.querySelectorAll("[data-cell]"), { y: 28, opacity: 0, stagger: 0.08, ease: "none", scrollTrigger: range });
      // the old way gets struck out as the new one arrives
      gsap.from(row.querySelector("[data-strike]"), {
        scaleX: 0,
        transformOrigin: "left center",
        ease: "none",
        scrollTrigger: { trigger: row, start: "top 70%", end: "top 45%", scrub: 0.8 },
      });
    });

    gsap.from("[data-figure]", {
      yPercent: 70,
      opacity: 0,
      stagger: 0.1,
      ease: "none",
      scrollTrigger: { trigger: "[data-stats]", start: "top 95%", end: "top 55%", scrub: 0.8 },
    });

    scrubExit(root.current?.querySelector("[data-exit]") ?? null);
  });

  return (
    <section id="transformation" ref={root} className="l-section">
      <div data-exit className="l-shell">
        <SectionLabel index="02">The solution</SectionLabel>
        <div className="l-grid mt-10 gap-y-8 items-end">
          <h2 data-lines className="t-l col-span-12 md:col-span-9">
            Your content stack, rebuilt into one unfair advantage
          </h2>
          <p className="t-s col-span-12 md:col-span-3 md:text-right">Six daily problems. One engine.</p>
        </div>

        <div className="mt-[12vh]">
          <div className="l-grid t-xs t-faint pb-4 max-md:hidden">
            <span className="col-span-2" />
            <span className="col-span-4">Before</span>
            <span className="col-span-4">With Ittera</span>
            <span className="col-span-2 text-right">Impact</span>
          </div>
          {ITEMS.map((item) => (
            <div key={item.label} data-row className="l-grid l-rule-t gap-y-2 py-6 items-baseline">
              <p data-cell className="t-xs col-span-12 md:col-span-2">{item.label}</p>
              <p data-cell className="t-s t-faint col-span-12 md:col-span-4 md:pr-8">
                <span className="relative">
                  {item.before}
                  <span
                    data-strike
                    aria-hidden="true"
                    className="absolute left-0 right-0 top-1/2 h-px bg-current"
                  />
                </span>
              </p>
              <p data-cell className="t-s t-s-strong col-span-9 md:col-span-4">{item.after}</p>
              <p data-cell className="t-xs t-accent col-span-3 md:col-span-2 text-right">{item.impact}</p>
            </div>
          ))}
        </div>

        <div data-stats className="mt-[14vh] grid grid-cols-2 md:grid-cols-4 gap-y-10 l-rule-t l-rule-hard">
          {STATS.map((stat) => (
            <div key={stat.label} className="pt-6 pr-4">
              <div className="overflow-hidden">
                <p data-figure className="t-l">{stat.value}</p>
              </div>
              <p className="t-xs mt-3">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
