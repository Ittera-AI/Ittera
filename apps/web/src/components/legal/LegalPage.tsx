import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import GridLines from "@/components/landing/GridLines";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { ROUTES } from "@/lib/routes";

export type LegalSection = { id: string; title: string; body: ReactNode };

export const LEGAL_CONTACT = "admin.ittera@gmail.com";
export const LEGAL_OPERATORS = "Kshitij Singh and Ujjawal Anand";
export const LEGAL_EFFECTIVE = "2 December 2026";

const pad = (n: number) => String(n).padStart(2, "0");

function Toc({ sections }: { sections: LegalSection[] }) {
  return (
    <ol className="l-legal-toc mt-3 border-t border-[var(--l-rule-soft)] pb-2 max-lg:columns-2 max-sm:columns-1">
      {sections.map((s, i) => (
        <li key={s.id} className="break-inside-avoid">
          <a href={`#${s.id}`} className="t-s">
            <span className="t-xs t-accent pt-[3px]">{pad(i + 1)}</span>
            {s.title}
          </a>
        </li>
      ))}
    </ol>
  );
}

/**
 * Shared layout for the public Terms and Privacy pages. Server-rendered, so the
 * text is readable without JavaScript and by search engines.
 */
export default function LegalPage({
  label,
  title,
  intro,
  summary,
  sections,
  next,
}: {
  label: string;
  title: string;
  intro: ReactNode;
  /** Plain-language points shown before the full text. */
  summary: ReactNode[];
  sections: LegalSection[];
  next: { href: string; label: string };
}) {
  return (
    <div className="landing min-h-screen overflow-x-clip">
      <GridLines />
      <header className="l-nav" data-scrolled="true">
        <div className="l-shell flex h-16 items-center justify-between gap-4">
          <Link
            href={ROUTES.home}
            className="uppercase leading-none text-[22px]"
            style={{
              fontFamily: "var(--font-display), 'Arial Narrow', sans-serif",
              fontVariationSettings: '"wdth" 62, "wght" 800',
              letterSpacing: "-0.02em",
              color: "var(--l-ink)",
            }}
          >
            Ittera
          </Link>
          <nav aria-label="Legal" className="flex items-center gap-5">
            <Link href={ROUTES.terms} className="t-xs hover:text-[var(--l-ink)] max-sm:hidden">
              Terms
            </Link>
            <Link href={ROUTES.privacyPolicy} className="t-xs hover:text-[var(--l-ink)] max-sm:hidden">
              Privacy
            </Link>
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <main className="relative z-[1] l-shell pb-16 pt-28 md:pt-36">
        <p className="t-xs">
          <span className="t-accent">[Legal]</span> {label}
        </p>
        <h1 className="t-l mt-5 max-w-[14ch]">{title}</h1>

        {/* Key facts */}
        <dl className="mt-10 grid grid-cols-1 border-y border-[var(--l-rule-soft)] sm:grid-cols-3">
          {[
            ["Effective", LEGAL_EFFECTIVE],
            ["Operated by", `${LEGAL_OPERATORS}, India`],
            ["Contact", LEGAL_CONTACT],
          ].map(([k, v], i) => (
            <div
              key={k}
              className={`py-4 sm:px-4 ${i > 0 ? "border-t border-[var(--l-rule-soft)] sm:border-l sm:border-t-0" : "sm:pl-0"}`}
            >
              <dt className="t-xs t-faint">{k}</dt>
              <dd className="t-s t-s-strong mt-1 break-words">
                {k === "Contact" ? (
                  <a href={`mailto:${v}`} className="l-legal-link">
                    {v}
                  </a>
                ) : (
                  v
                )}
              </dd>
            </div>
          ))}
        </dl>

        <div className="l-grid mt-12 gap-y-12 md:mt-16">
          {/* Contents: sticky list on wide screens, a fold-out on smaller ones */}
          <aside className="col-span-12 lg:col-span-3">
            <div className="hidden lg:sticky lg:top-24 lg:block">
              <p className="t-xs t-faint">Contents</p>
              <Toc sections={sections} />
            </div>
            <details className="l-legal-fold border-y border-[var(--l-rule-soft)] lg:hidden">
              <summary className="t-xs flex cursor-pointer items-center justify-between py-4">
                Contents · {sections.length} sections
                <span className="l-legal-fold__icon t-accent" aria-hidden="true">+</span>
              </summary>
              <Toc sections={sections} />
            </details>
          </aside>

          <div className="col-span-12 lg:col-start-5 lg:col-span-8">
            <div className="t-s l-legal">{intro}</div>

            {/* The short version */}
            <div className="l-raised mt-8 grid border border-[var(--l-rule-soft)] md:grid-cols-[120px_1fr]">
              <div className="l-hatch border-b border-[var(--l-rule-soft)] p-4 md:border-b-0 md:border-r">
                <p className="t-xs t-accent">In short</p>
              </div>
              <ul className="t-s l-legal p-4 md:p-5">
                {summary.map((point, i) => (
                  <li key={i}>{point}</li>
                ))}
              </ul>
            </div>

            <div className="mt-12">
              {sections.map((s, i) => (
                <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="l-legal-sec l-rule-t py-8">
                  <h2 id={`${s.id}-h`} className="t-s t-s-strong flex gap-4">
                    <span className="t-xs t-accent pt-[3px]">{pad(i + 1)}</span>
                    {s.title}
                  </h2>
                  <div className="t-s l-legal mt-4 sm:pl-[34px]">{s.body}</div>
                </section>
              ))}
            </div>

            <div className="l-rule-t flex flex-wrap items-center justify-between gap-4 pt-8">
              <p className="t-xs t-faint">
                Questions? <a href={`mailto:${LEGAL_CONTACT}`} className="l-legal-link normal-case">{LEGAL_CONTACT}</a>
              </p>
              <Link href={next.href} className="l-btn">
                {next.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-[1] l-shell flex flex-wrap justify-between gap-4 border-t border-[var(--l-rule-soft)] py-6">
        <p className="t-xs t-faint">© {new Date().getFullYear()} Ittera</p>
        <p className="flex gap-5">
          <Link href={ROUTES.home} className="t-xs hover:text-[var(--l-ink)]">Home</Link>
          <Link href={ROUTES.terms} className="t-xs hover:text-[var(--l-ink)]">Terms</Link>
          <Link href={ROUTES.privacyPolicy} className="t-xs hover:text-[var(--l-ink)]">Privacy</Link>
        </p>
      </footer>
    </div>
  );
}
