"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { ScrollTrigger, canAnimate, gsap } from "@/lib/landing-motion";
import { registerSmoothScroll } from "@/lib/scroll-lock";

/**
 * Lenis smooth scrolling driven by GSAP's ticker so every ScrollTrigger scrub
 * reads the same, already-smoothed scroll position. Skipped entirely when the
 * visitor prefers reduced motion.
 */
export default function SmoothScroll({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (!canAnimate()) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      lerp: 0.09,
      wheelMultiplier: 0.9,
      anchors: { offset: -72 },
      autoRaf: false,
    });

    lenis.on("scroll", ScrollTrigger.update);
    // Dialogs (the sign-in popup) stop it while they're open.
    registerSmoothScroll(lenis);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    // Layout settles after fonts load; re-measure every trigger once.
    void document.fonts?.ready.then(() => ScrollTrigger.refresh());

    return () => {
      gsap.ticker.remove(tick);
      registerSmoothScroll(null);
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}
