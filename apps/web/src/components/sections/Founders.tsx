"use client";

import { useRef } from "react";
import Image from "next/image";
import { Github, Linkedin } from "lucide-react";
import SectionLabel from "@/components/landing/SectionLabel";
import { useLandingScene } from "@/hooks/useLandingScene";
import { gsap, scrubExit, scrubLines } from "@/lib/landing-motion";

const founders = [
  {
    name: "Kshitij Singh",
    role: "Co-Founder",
    bio: "Architecting the product and intelligence layer behind real-time analytics and trend detection.",
    photo: "/founders/kshitij.png",
    tags: ["Product", "ML/AI", "Strategy"],
    social: {
      github: "https://github.com/Kshitij-KS",
      linkedin: "https://www.linkedin.com/in/kshitij-singh-ks/",
    },
  },
  {
    name: "Ujjawal Anand",
    role: "Co-Founder",
    bio: "Building the AI and growth engine that turns audience signal into repeatable momentum.",
    photo: "/founders/ujjawal.png",
    tags: ["AI Strategy", "Growth", "Engineering"],
    social: {
      github: "https://github.com/anand-official",
      linkedin: "https://www.linkedin.com/in/ujjawalanandofficial/",
    },
  },
];

export default function Founders() {
  const root = useRef<HTMLElement>(null);

  useLandingScene(root, () => {
    scrubLines(root.current?.querySelector("[data-lines]") ?? null);

    gsap.utils.toArray<HTMLElement>("[data-founder]").forEach((card) => {
      const range = { trigger: card, start: "top 92%", end: "top 40%", scrub: 0.8 };
      gsap.fromTo(
        card.querySelector("[data-photo]"),
        { clipPath: "inset(100% 0% 0% 0%)" },
        { clipPath: "inset(0% 0% 0% 0%)", ease: "none", scrollTrigger: range },
      );
      gsap.from(card.querySelector("[data-photo] img"), { scale: 1.25, ease: "none", scrollTrigger: range });
      gsap.from(card.querySelector("[data-name]"), { yPercent: 40, opacity: 0, ease: "none", scrollTrigger: range });
    });

    scrubExit(root.current?.querySelector("[data-exit]") ?? null);
  });

  return (
    <section id="team" ref={root} className="l-section">
      <div data-exit className="l-shell">
        <SectionLabel index="05">Team</SectionLabel>
        <div className="l-grid mt-10 gap-y-8 items-end">
          <h2 data-lines className="t-l col-span-12 md:col-span-8">Built by people who get it.</h2>
          <p className="t-s t-measure col-span-12 md:col-start-10 md:col-span-3">
            We&apos;ve been creators, built creator tools and scaled creator platforms. Ittera is the product we
            always wanted.
          </p>
        </div>

        <div className="l-grid mt-10 md:mt-[7vh] gap-y-14">
          {founders.map((founder, i) => (
            <article
              key={founder.name}
              data-founder
              className={`col-span-12 md:col-span-5 ${i === 1 ? "md:col-start-8 md:mt-[12vh]" : ""}`}
            >
              <div data-photo className="relative aspect-[4/5] overflow-hidden border border-[var(--l-rule-soft)]">
                <Image
                  src={founder.photo}
                  alt={founder.name}
                  fill
                  sizes="(min-width: 900px) 40vw, 100vw"
                  className="object-cover grayscale transition-[filter] duration-500 hover:grayscale-0"
                />
              </div>
              <div className="mt-6 flex items-start justify-between gap-6">
                <p className="t-xs">{founder.role}</p>
                <div className="flex gap-2">
                  <a
                    href={founder.social.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${founder.name} on GitHub`}
                    className="l-btn l-btn--sm"
                  >
                    <Github className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                  <a
                    href={founder.social.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${founder.name} on LinkedIn`}
                    className="l-btn l-btn--sm"
                  >
                    <Linkedin className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
              <h3 data-name className="t-l mt-4">{founder.name}</h3>
              <p className="t-s t-measure mt-6">{founder.bio}</p>
              <ul className="mt-5 flex flex-wrap gap-2">
                {founder.tags.map((tag) => (
                  <li key={tag} className="t-xs border border-[var(--l-rule-soft)] px-2 py-1">{tag}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
