"use client";

import { Fragment, useRef } from "react";
import { useLandingScene } from "@/hooks/useLandingScene";
import { ScrollTrigger, gsap } from "@/lib/landing-motion";

/*
 * A two-row band of the four modules between the solution and the feature
 * tour. Position is scrubbed to scroll: each row drifts about a quarter of the
 * screen width while the band crosses the viewport, well under scroll speed,
 * so it reads as a slow drift. Scroll speed leans the type slightly.
 */
const MODULES = ["Smart calendar", "Repurposing engine", "Engagement coach", "Trend radar"];
const REPEAT = 1;

function Row({ outline }: { outline?: boolean }) {
  return (
    <div data-marquee-row className="l-marquee__row">
      {Array.from({ length: REPEAT * 2 }).map((_, n) => (
        <Fragment key={n}>
          {MODULES.map((name) => (
            <span key={`${n}-${name}`} className="flex items-center">
              <span className={`t-xl ${outline ? "t-outline" : ""}`}>{name}</span>
              <span className="mx-[0.06em] inline-block h-[0.2em] w-[0.2em] bg-[var(--l-accent-fill)] t-xl" />
            </span>
          ))}
        </Fragment>
      ))}
    </div>
  );
}

export default function ModuleMarquee() {
  const root = useRef<HTMLElement>(null);

  useLandingScene(root, () => {
    const [first, second] = gsap.utils.toArray<HTMLElement>("[data-marquee-row]");
    const range = { trigger: root.current, start: "top bottom", end: "bottom top", scrub: 1, invalidateOnRefresh: true };
    const travel = () => window.innerWidth * 0.26;
    gsap.fromTo(first, { x: 0 }, { x: () => -travel(), ease: "none", scrollTrigger: range });
    gsap.fromTo(second, { x: () => -travel() }, { x: 0, ease: "none", scrollTrigger: range });

    const lean = gsap.quickTo("[data-marquee-skew]", "skewX", { duration: 0.9, ease: "power3.out" });
    ScrollTrigger.create({
      trigger: root.current,
      start: "top bottom",
      end: "bottom top",
      onUpdate: (self) => lean(gsap.utils.clamp(-4, 4, self.getVelocity() / -700)),
    });
    const settle = () => lean(0);
    ScrollTrigger.addEventListener("scrollEnd", settle);
    return () => ScrollTrigger.removeEventListener("scrollEnd", settle);
  });

  return (
    <section ref={root} aria-label="Modules" className="relative z-[1] l-marquee py-6 md:py-[6vh]">
      <p className="sr-only">{MODULES.join(", ")}</p>
      <div data-marquee-skew aria-hidden="true" className="flex flex-col gap-[0.6vw]">
        <Row />
        <Row outline />
      </div>
    </section>
  );
}
