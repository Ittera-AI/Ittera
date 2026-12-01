"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useLandingScene } from "@/hooks/useLandingScene";
import { gsap } from "@/lib/landing-motion";

export default function DemoStrip() {
  const root = useRef<HTMLElement>(null);

  useLandingScene(root, ({ isDesktop }) => {
    // The panel opens from a small window to the full width as it reaches the middle.
    gsap
      .timeline({
        scrollTrigger: { trigger: root.current, start: "top 95%", end: "center 55%", scrub: true },
      })
      .fromTo(
        "[data-panel]",
        { clipPath: isDesktop ? "inset(22% 30% 22% 30%)" : "inset(10% 8% 10% 8%)" },
        { clipPath: "inset(0% 0% 0% 0%)", ease: "none" },
        0,
      )
      .from("[data-panel-copy]", { yPercent: 40, opacity: 0, ease: "none" }, 0.25);
  });

  return (
    <section ref={root} className="relative z-[1] py-[14vh]">
      <div className="l-shell">
        <div
          data-panel
          className="relative overflow-hidden px-[var(--l-gutter)] py-[16vh]"
          style={{ background: "var(--l-invert-bg)", color: "var(--l-invert-ink)" }}
        >
          <div data-panel-copy className="l-grid items-end gap-y-10">
            <h2 className="t-l col-span-12 md:col-span-8" style={{ color: "var(--l-invert-ink)" }}>
              See the full product in action
            </h2>
            <div className="col-span-12 md:col-start-10 md:col-span-3 flex flex-col gap-6 md:items-end">
              <p className="t-s md:text-right" style={{ color: "var(--l-invert-ink)", opacity: 0.65 }}>
                Six workspaces, three scenarios, real strategy. No account needed.
              </p>
              <Link href="/demo" className="l-btn l-btn--invert">
                Open live demo <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
