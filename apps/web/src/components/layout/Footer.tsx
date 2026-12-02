"use client";

import { useRef } from "react";
import Link from "next/link";
import { useLandingScene } from "@/hooks/useLandingScene";
import { gsap } from "@/lib/landing-motion";
import { ROUTES } from "@/lib/routes";

/* Only destinations that exist today; placeholder links were removed. */
const FOOTER_LINKS = [
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Team", href: "#team" },
  { label: "FAQ", href: "#faq" },
  { label: "Demo", href: "/demo" },
  { label: "Waitlist", href: "#waitlist" },
];

export default function Footer() {
  const root = useRef<HTMLElement>(null);

  useLandingScene(root, () => {
    // The wordmark rises out of the bottom edge as the page ends.
    gsap.from("[data-wordmark]", {
      yPercent: 55,
      ease: "none",
      scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom bottom", scrub: true },
    });
  });

  return (
    <footer ref={root} className="landing relative z-[1] overflow-hidden pt-12 md:pt-[9vh]">
      <div className="l-shell">
        <div className="l-grid gap-y-10 l-rule-t pt-8">
          <p className="t-s t-measure col-span-12 md:col-span-4">
            The AI content strategy engine for creators, founders and marketers who play to win.
          </p>
          <ul className="col-span-12 md:col-start-7 md:col-span-6 grid grid-cols-2 sm:grid-cols-3 gap-y-3">
            {FOOTER_LINKS.map((link) =>
              link.href.startsWith("#") ? (
                <li key={link.label}>
                  <a href={link.href} className="t-xs hover:text-[var(--l-ink)]">{link.label}</a>
                </li>
              ) : (
                <li key={link.label}>
                  <Link href={link.href} className="t-xs hover:text-[var(--l-ink)]">{link.label}</Link>
                </li>
              ),
            )}
          </ul>
        </div>
      </div>

      <div className="l-shell mt-12 md:mt-[7vh] flex flex-wrap justify-between gap-4">
        <p className="t-xs t-faint">© {new Date().getFullYear()} Ittera</p>
        <p className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href={ROUTES.terms} className="t-xs t-faint hover:text-[var(--l-ink)]">Terms</Link>
          <Link href={ROUTES.privacyPolicy} className="t-xs t-faint hover:text-[var(--l-ink)]">Privacy</Link>
          <a href="mailto:admin.ittera@gmail.com" className="t-xs t-faint hover:text-[var(--l-ink)]">Contact</a>
        </p>
      </div>

      <div aria-hidden="true" className="mt-6 overflow-hidden">
        <p data-wordmark className="l-wordmark -mb-[3.5vw] text-center">Ittera</p>
      </div>
    </footer>
  );
}
