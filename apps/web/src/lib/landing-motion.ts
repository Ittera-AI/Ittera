"use client";

/**
 * Landing-page motion primitives: one GSAP registration point and a few
 * scroll-scrubbed helpers shared by every section. Everything here is a
 * no-op when the browser can't animate (SSR, tests without matchMedia) and
 * callers gate it behind `prefers-reduced-motion: no-preference`.
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);
}

export { gsap, ScrollTrigger, SplitText, useGSAP };

export const MOTION_OK = "(prefers-reduced-motion: no-preference)";
export const DESKTOP = "(min-width: 768px)";

export function canAnimate(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function";
}

type ScrubRange = { start?: string; end?: string; scrub?: number | boolean };

/**
 * Masked line-by-line reveal, scrubbed to scroll. Re-splits on resize and
 * after fonts load so line breaks always match the rendered text.
 */
export function scrubLines(target: Element | null, range: ScrubRange = {}) {
  if (!target) return;
  SplitText.create(target, {
    type: "lines",
    mask: "lines",
    linesClass: "l-split-line",
    autoSplit: true,
    onSplit(self) {
      return gsap.from(self.lines, {
        yPercent: 110,
        ease: "none",
        stagger: 0.12,
        scrollTrigger: {
          trigger: target,
          start: range.start ?? "top 90%",
          end: range.end ?? "top 50%",
          scrub: range.scrub ?? 0.8,
        },
      });
    },
  });
}

/** Rows or blocks rising into place, scrubbed. */
export function scrubRise(targets: gsap.TweenTarget, trigger: Element | null, range: ScrubRange = {}) {
  if (!trigger) return;
  gsap.from(targets, {
    y: 64,
    opacity: 0,
    ease: "none",
    stagger: 0.1,
    scrollTrigger: {
      trigger,
      start: range.start ?? "top 85%",
      end: range.end ?? "top 35%",
      scrub: range.scrub ?? 0.8,
    },
  });
}

/**
 * Content dissolving upward as it leaves the viewport. This is what makes
 * one section melt into the next instead of ending on a hard edge.
 */
export function scrubExit(target: Element | null) {
  if (!target) return;
  gsap.to(target, {
    yPercent: -6,
    opacity: 0.12,
    ease: "none",
    scrollTrigger: {
      trigger: target,
      start: "bottom 45%",
      end: "bottom top",
      scrub: true,
    },
  });
}
