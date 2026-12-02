"use client";

import { useRef, useState } from "react";
import { useLandingScene } from "@/hooks/useLandingScene";
import { gsap } from "@/lib/landing-motion";

/*
 * "12+ hours a week on content operations that should take two", drawn as the
 * creator's own calendar. Scroll books the week solid with operations work
 * while a now-line sweeps across it; then the work is wiped off and only the
 * two hours Ittera leaves you (review, approve) stay on the calendar.
 * The split per task is illustrative; only the 12+ and 2 come from the copy.
 */
type Block = { day: number; start: number; span: number; task: string; detail: string; kept?: boolean };

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const ROWS = 4; // 09:00 to 13:00
const FIRST_HOUR = 9;

const BLOCKS: Block[] = [
  { day: 0, start: 0, span: 2, task: "Tool juggling", detail: "Switching between 5+ disconnected tools" },
  { day: 0, start: 2, span: 2, task: "ROI by hand", detail: "Proving what content actually did" },
  { day: 1, start: 1, span: 2, task: "Manual analysis", detail: "Pulling numbers platform by platform" },
  { day: 2, start: 0, span: 2, task: "Timing guesswork", detail: "Guessing when to post" },
  { day: 3, start: 2, span: 2, task: "Reformatting", detail: "Rewriting each post for every platform" },
  { day: 4, start: 0, span: 2, task: "Trend chasing", detail: "Catching trends after they peak" },
  { day: 2, start: 2, span: 1, task: "Review plan", detail: "Check the week Ittera planned", kept: true },
  { day: 3, start: 0, span: 1, task: "Approve & publish", detail: "Sign off and let it ship", kept: true },
];

const time = (row: number) => `${String(FIRST_HOUR + row).padStart(2, "0")}:00`;

// Duration first, then the task, both top-aligned, so a one-hour block never clips its text.
function Label({ block, strong }: { block: Block; strong?: boolean }) {
  return (
    <span className="absolute inset-0 flex flex-col gap-1 overflow-hidden p-2 md:p-2.5 text-left">
      <span className="t-xs" style={{ color: "inherit", opacity: strong ? 0.7 : 1 }}>
        {block.span}h
      </span>
      <span className="t-xs" style={{ color: "inherit" }}>
        {block.task}
      </span>
    </span>
  );
}

export default function LostWeek() {
  const root = useRef<HTMLElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState<number | null>(null);

  useLandingScene(root, ({ isDesktop }) => {
    const counter = { value: 0 };
    const render = () => {
      if (countRef.current) countRef.current.textContent = String(Math.round(counter.value));
    };

    // Start from an empty week (the markup itself shows the end state).
    gsap.set("[data-fill]", { clipPath: "inset(0% 0% 100% 0%)" });
    gsap.set("[data-keep]", { clipPath: "inset(100% 0% 0% 0%)" });
    gsap.set("[data-plus]", { opacity: 0 });
    gsap.set("[data-after]", { opacity: 0, y: 16 });
    gsap.set("[data-before]", { opacity: 1, y: 0 });
    gsap.set("[data-now]", { left: "0%", opacity: 0 });
    render();

    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: isDesktop
        ? { trigger: "[data-pin]", start: "center center", end: "+=180%", pin: true, scrub: 0.8 }
        : { trigger: "[data-pin]", start: "top 70%", end: "bottom 30%", scrub: 0.8 },
    });

    // 1. The now-line sweeps the week and books it solid, day by day.
    tl.to("[data-now]", { opacity: 1, duration: 0.1 }, 0)
      .to("[data-now]", { left: "100%", duration: 1.8 }, 0)
      .to("[data-fill]", { clipPath: "inset(0% 0% 0% 0%)", duration: 0.35, stagger: 0.28 }, 0.05)
      .to(counter, { value: 12, duration: 1.8, onUpdate: render }, 0)
      .to("[data-plus]", { opacity: 1, duration: 0.2 }, 1.6)
      .to("[data-now]", { opacity: 0, duration: 0.2 }, 1.8)
      // 2. The operations work is wiped off; the two hours you keep stay.
      .to("[data-fill]", { clipPath: "inset(100% 0% 0% 0%)", duration: 0.5, stagger: 0.06 }, 2.3)
      .to("[data-keep]", { clipPath: "inset(0% 0% 0% 0%)", duration: 0.4, stagger: 0.15 }, 2.6)
      .to("[data-plus]", { opacity: 0, duration: 0.15 }, 2.3)
      .to(counter, { value: 2, duration: 0.8, onUpdate: render }, 2.3)
      .to("[data-before]", { opacity: 0, y: -16, duration: 0.3 }, 2.4)
      .to("[data-after]", { opacity: 1, y: 0, duration: 0.3 }, 2.7)
      .to({}, { duration: 0.4 });
  });

  const current = active === null ? null : BLOCKS[active];
  const readout = current
    ? `${DAYS[current.day]} ${time(current.start)}-${time(current.start + current.span)} · ${current.task}: ${current.detail}. ${
        current.kept ? "With Ittera: the hour you keep." : "With Ittera: handled for you."
      }`
    : null;

  return (
    <section id="cost" ref={root} aria-labelledby="lost-week-title" className="relative z-[1]">
      <div data-pin className="l-shell py-[var(--l-section)] md:py-12">
        <div className="flex items-start justify-between gap-6">
          <p className="t-xs"><span className="t-accent">[01]</span> What it costs</p>
          <p className="t-xs text-right t-faint">Illustrative week · 1 block = 1 hour</p>
        </div>

        <div className="l-grid mt-8 md:mt-[5vh] gap-y-10 items-end">
          <div className="col-span-12 md:col-span-4">
            <h2 id="lost-week-title" className="sr-only">
              The average creator loses 12+ hours a week to content operations that should take two.
            </h2>
            <p className="t-xl tabular-nums leading-none" aria-hidden="true">
              <span ref={countRef}>2</span>
              <span data-plus className="t-accent" style={{ opacity: 0 }}>+</span>
            </p>
            <p className="t-xs mt-3" aria-hidden="true">hours / week</p>
            <div className="relative mt-6 min-h-[4.8em]" aria-hidden="true">
              <p data-before className="t-s t-measure absolute inset-x-0 top-0" style={{ opacity: 0 }}>
                Booked every week by the average creator for <strong>content operations</strong>.
              </p>
              <p data-after className="t-s t-measure absolute inset-x-0 top-0">
                What it should take, down from 12+. <strong>Ittera gives back the other 10.</strong>
              </p>
            </div>
            <div className="mt-6 flex gap-5 t-xs">
              <span className="flex items-center gap-2">
                <span className="inline-block h-2.5 w-2.5 bg-[var(--l-ink)]" /> Operations
              </span>
              <span className="flex items-center gap-2">
                <span className="inline-block h-2.5 w-2.5 bg-[var(--l-accent-fill)]" /> With Ittera
              </span>
            </div>
          </div>

          <div className="col-span-12 md:col-start-6 md:col-span-7">
            <div className="l-week">
              <span className="l-week__corner" aria-hidden="true" />
              {DAYS.map((day, d) => (
                <span key={day} className="l-week__day t-xs" style={{ gridColumn: d + 2 }}>
                  {day}
                </span>
              ))}
              {Array.from({ length: ROWS }).map((_, r) => (
                <span key={r} className="l-week__time t-xs t-faint" style={{ gridRow: r + 2 }}>
                  {time(r).slice(0, 2)}
                </span>
              ))}
              {DAYS.map((day, d) =>
                Array.from({ length: ROWS }).map((_, r) => (
                  <span
                    key={`${day}-${r}`}
                    aria-hidden="true"
                    className="l-week__cell"
                    style={{ gridColumn: d + 2, gridRow: r + 2 }}
                  />
                )),
              )}

              <div className="l-week__body" aria-hidden="true">
                <span data-now className="l-week__now" style={{ opacity: 0 }} />
              </div>

              {BLOCKS.map((block, i) => (
                <button
                  key={block.task}
                  type="button"
                  aria-label={`${DAYS[block.day]} ${time(block.start)}, ${block.span} hour${block.span > 1 ? "s" : ""}: ${block.detail}`}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  onClick={() => setActive((cur) => (cur === i ? null : i))}
                  className={`l-week__block ${block.kept ? "is-kept" : ""} ${active === i ? "is-active" : ""}`}
                  style={{ gridColumn: block.day + 2, gridRow: `${block.start + 2} / span ${block.span}` }}
                >
                  <span className="l-week__ghost t-faint">
                    <Label block={block} />
                  </span>
                  {!block.kept && (
                    <span data-fill aria-hidden="true" className="l-week__fill" style={{ clipPath: "inset(0% 0% 100% 0%)" }}>
                      <Label block={block} strong />
                    </span>
                  )}
                  {block.kept && (
                    <span data-keep aria-hidden="true" className="l-week__keep">
                      <Label block={block} strong />
                    </span>
                  )}
                </button>
              ))}
            </div>

            <p className="t-s mt-4 min-h-[3.1em] max-w-[60ch]" aria-live="polite">
              {readout ?? <span className="t-faint">Hover or tap a block to see where the hour goes.</span>}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
