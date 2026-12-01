"use client";

import { useId, useRef, useState } from "react";
import { Plus } from "lucide-react";
import SectionLabel from "@/components/landing/SectionLabel";
import { FAQ_ITEMS } from "@/lib/constants";
import { useLandingScene } from "@/hooks/useLandingScene";
import { gsap, scrubExit, scrubLines } from "@/lib/landing-motion";

export default function FAQ() {
  const [open, setOpen] = useState<number | null>(null);
  const root = useRef<HTMLElement>(null);
  const baseId = useId();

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
            </div>
          </div>

          <ol className="col-span-12 md:col-start-7 md:col-span-6 l-rule-b">
            {FAQ_ITEMS.map((item, i) => {
              const isOpen = open === i;
              const panelId = `${baseId}-panel-${i}`;
              return (
                <li key={item.question} data-faq className="l-rule-t">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="flex w-full items-start gap-6 py-6 text-left"
                  >
                    <span className="t-xs t-accent pt-[3px]">{String(i + 1).padStart(2, "0")}</span>
                    <span className="t-s t-s-strong flex-1">{item.question}</span>
                    <Plus
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 transition-transform duration-300"
                      style={{ transform: isOpen ? "rotate(45deg)" : "none" }}
                    />
                  </button>
                  <div
                    id={panelId}
                    role="region"
                    hidden={!isOpen}
                    className="pb-8 pl-[calc(11px*2+24px)] pr-10"
                  >
                    <p className="t-s t-measure">{item.answer}</p>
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
