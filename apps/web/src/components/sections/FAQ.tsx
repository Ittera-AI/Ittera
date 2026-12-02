"use client";

import { useId, useRef, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import SectionLabel from "@/components/landing/SectionLabel";
import { FAQ_ITEMS } from "@/lib/constants";
import { useLandingScene } from "@/hooks/useLandingScene";
import { gsap, scrubExit, scrubLines } from "@/lib/landing-motion";

const pad = (n: number) => String(n).padStart(2, "0");

export default function FAQ() {
  const [open, setOpen] = useState<number | null>(null);
  const root = useRef<HTMLElement>(null);
  const baseId = useId();
  const total = FAQ_ITEMS.length;
  // Index into the rolling numeral: 0 is "?", then one slot per question.
  const rollIndex = open === null ? 0 : open + 1;

  useLandingScene(root, () => {
    scrubLines(root.current?.querySelector("[data-lines]") ?? null);
    gsap.utils.toArray<HTMLElement>("[data-faq]").forEach((row) => {
      gsap.from(row, {
        y: 28,
        opacity: 0,
        ease: "none",
        scrollTrigger: { trigger: row, start: "top 95%", end: "top 72%", scrub: 0.8 },
      });
    });
    gsap.from("[data-roll]", {
      yPercent: 40,
      opacity: 0,
      ease: "none",
      scrollTrigger: { trigger: "[data-roll]", start: "top 95%", end: "top 65%", scrub: 0.8 },
    });
    scrubExit(root.current?.querySelector("[data-exit]") ?? null);
  });

  return (
    <section id="faq" ref={root} className="l-section">
      <div data-exit className="l-shell">
        <div className="l-grid gap-y-12">
          <div className="col-span-12 md:col-span-5">
            <div className="md:sticky md:top-28">
              <SectionLabel index="07">FAQ</SectionLabel>
              <h2 data-lines className="t-l mt-10">Questions answered</h2>

              {/* The open question's number rolls into place; "?" when none is open. */}
              <div data-roll className="mt-10 flex items-end gap-4 max-md:hidden" aria-hidden="true">
                <span className="t-xl t-outline l-roll">
                  <span style={{ transform: `translateY(${-rollIndex * 0.84}em)` }}>
                    <span>?</span>
                    {FAQ_ITEMS.map((_, i) => (
                      <span key={i}>{pad(i + 1)}</span>
                    ))}
                  </span>
                </span>
                <span className="t-xs pb-2">/ {pad(total)}</span>
              </div>

              <div className="mt-10 l-raised p-5 max-w-sm">
                <p className="t-s t-s-strong">Still have a question?</p>
                <p className="t-s mt-1">Join the waitlist and ask us directly. Every beta member gets a line to the team.</p>
                <a href="#waitlist" className="l-btn l-btn--sm mt-4">
                  Join the waitlist <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          <ol className="col-span-12 md:col-start-7 md:col-span-6 l-rule-b">
            {FAQ_ITEMS.map((item, i) => {
              const isOpen = open === i;
              const panelId = `${baseId}-panel-${i}`;
              const buttonId = `${baseId}-button-${i}`;
              return (
                <li key={item.question} data-faq data-open={isOpen} className="l-faq-item l-rule-t">
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="group flex w-full items-start gap-6 py-6 pl-4 pr-4 text-left"
                  >
                    <span className="t-xs t-accent pt-[3px]">{pad(i + 1)}</span>
                    <span className="t-s t-s-strong flex-1 transition-transform duration-300 group-hover:translate-x-1">
                      {item.question}
                    </span>
                    <span
                      className="grid h-7 w-7 shrink-0 place-items-center border border-[var(--l-rule-soft)] transition-colors duration-300"
                      style={isOpen ? { background: "var(--l-ink)", color: "var(--l-bg)", borderColor: "var(--l-ink)" } : undefined}
                    >
                      <Plus
                        aria-hidden="true"
                        className="h-3.5 w-3.5 transition-transform duration-300"
                        style={{ transform: isOpen ? "rotate(45deg)" : "none" }}
                      />
                    </span>
                  </button>
                  <div id={panelId} role="region" aria-labelledby={buttonId} data-open={isOpen} className="l-acc">
                    <div>
                      <p className="t-s pb-8 pl-[calc(16px+22px+24px)] pr-12 max-w-[60ch]">
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
