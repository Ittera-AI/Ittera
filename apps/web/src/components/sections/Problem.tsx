"use client";

import { useRef } from "react";
import SectionLabel from "@/components/landing/SectionLabel";
import { useLandingScene } from "@/hooks/useLandingScene";
import { gsap, scrubExit, scrubLines } from "@/lib/landing-motion";

const PAIN_POINTS = [
  {
    num: "01",
    title: "No unified strategy",
    description: "Spreadsheets, docs and five schedulers that never talk to each other.",
  },
  {
    num: "02",
    title: "You're guessing, not knowing",
    description: "Without your own audience data, you copy what worked for someone else.",
  },
  {
    num: "03",
    title: "Manual repurposing kills momentum",
    description: "By the time every platform version is done, the moment has passed.",
  },
  {
    num: "04",
    title: "Reactive, never strategic",
    description: "Always chasing trends instead of leading them.",
  },
];

export default function Problem() {
  const root = useRef<HTMLElement>(null);

  useLandingScene(root, () => {
    scrubLines(root.current?.querySelector("[data-lines]") ?? null);

    gsap.utils.toArray<HTMLElement>("[data-row]").forEach((row) => {
      const range = { trigger: row, start: "top 92%", end: "top 60%", scrub: 0.8 };
      gsap.from(row.querySelector("[data-row-body]"), { y: 40, opacity: 0, ease: "none", scrollTrigger: range });
      gsap.from(row.querySelector("[data-rule]"), {
        scaleX: 0,
        transformOrigin: "left center",
        ease: "none",
        scrollTrigger: range,
      });
    });

    gsap.from("[data-stat-figure]", {
      yPercent: 60,
      opacity: 0,
      ease: "none",
      scrollTrigger: { trigger: "[data-stat]", start: "top 95%", end: "top 50%", scrub: 0.8 },
    });

    scrubExit(root.current?.querySelector("[data-exit]") ?? null);
  });

  return (
    <section id="problem" ref={root} className="l-section">
      <div data-exit className="l-shell">
        <div className="l-grid gap-y-16">
          <div className="col-span-12 md:col-span-6">
            <div className="md:sticky md:top-28">
              <SectionLabel index="01">The problem</SectionLabel>
              <h2 data-lines className="t-l mt-10">Content strategy is broken</h2>
              <p className="t-s t-measure mt-8">
                Creators and marketers drown in tools that don&apos;t work together, managing content instead of
                making it.
              </p>
            </div>
          </div>

          <ol className="col-span-12 md:col-start-8 md:col-span-5">
            {PAIN_POINTS.map((point) => (
              <li key={point.num} data-row className="relative py-8">
                <span data-rule aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-[var(--l-rule)]" />
                <div data-row-body className="flex gap-6">
                  <span className="t-xs t-accent pt-[3px]">{point.num}</span>
                  <div>
                    <p className="t-s t-s-strong">{point.title}</p>
                    <p className="t-s mt-2">{point.description}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div data-stat className="l-grid mt-[18vh] items-end gap-y-6">
          <p data-stat-figure className="t-xl col-span-12 md:col-span-7">12+ hrs</p>
          <p className="t-s t-measure col-span-12 md:col-start-9 md:col-span-4">
            a week the average creator loses to content operations that should take two.
          </p>
        </div>
      </div>
    </section>
  );
}
