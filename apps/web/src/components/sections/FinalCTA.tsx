"use client";

import { useRef } from "react";
import { ArrowRight } from "lucide-react";
import { useLandingScene } from "@/hooks/useLandingScene";
import { gsap } from "@/lib/landing-motion";

const LINES = ["The creators who dominate tomorrow", "started their flywheel yesterday."];

export default function FinalCTA() {
  const root = useRef<HTMLElement>(null);

  useLandingScene(root, () => {
    // The two lines slide past each other in opposite directions.
    const range = { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true };
    gsap.fromTo("[data-line-a]", { xPercent: 8 }, { xPercent: -18, ease: "none", scrollTrigger: range });
    gsap.fromTo("[data-line-b]", { xPercent: -22 }, { xPercent: 4, ease: "none", scrollTrigger: range });
    gsap.from("[data-cta]", {
      y: 40,
      opacity: 0,
      ease: "none",
      scrollTrigger: { trigger: "[data-cta]", start: "top 95%", end: "top 70%", scrub: 0.8 },
    });
  });

  return (
    <section id="final-cta" ref={root} className="relative z-[1] overflow-hidden pt-[calc(var(--l-section)*0.6)] pb-[calc(var(--l-section)*0.5)]">
      <h2 className="sr-only">{LINES.join(" ")}</h2>
      <div aria-hidden="true" className="flex flex-col gap-2">
        <p data-line-a className="t-xl whitespace-nowrap pl-[var(--l-gutter)]">{LINES[0]}</p>
        <p data-line-b className="t-xl t-outline whitespace-nowrap pl-[var(--l-gutter)]">{LINES[1]}</p>
      </div>

      <div data-cta className="l-shell mt-10 md:mt-[7vh] l-grid items-end gap-y-8">
        <p className="t-s col-span-12 md:col-span-4">
          <strong>Don&apos;t wait.</strong>{" "}No credit card. No spam. Just early access to the product we&apos;re
          building for you.
        </p>
        <div className="col-span-12 md:col-start-9 md:col-span-4 flex md:justify-end">
          <a href="#waitlist" className="l-btn l-btn--solid">
            Claim my spot <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
