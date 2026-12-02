import Link from "next/link";
import { ArrowRight } from "lucide-react";
import GridLines from "@/components/landing/GridLines";
import ThemeToggle from "@/components/ui/ThemeToggle";

/** Any unknown address lands here instead of an unstyled framework page. */
export default function NotFound() {
  return (
    <div className="landing min-h-screen overflow-x-clip">
      <GridLines />
      <header className="l-nav" data-scrolled="true">
        <div className="l-shell flex h-16 items-center justify-between gap-4">
          <Link
            href="/"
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
          <ThemeToggle />
        </div>
      </header>

      <main className="relative z-[1] l-shell flex min-h-screen flex-col justify-center pb-16 pt-28">
        <p className="t-xs">
          <span className="t-accent">[404]</span> Page not found
        </p>
        <h1 className="t-xl mt-6">Nothing here</h1>
        <p className="t-s t-measure mt-6">That address doesn&apos;t exist or has moved.</p>
        <div className="mt-10 flex flex-wrap gap-2">
          <Link href="/" className="l-btn l-btn--solid">
            Back to home <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link href="/demo" className="l-btn">
            Try the demo
          </Link>
        </div>
      </main>
    </div>
  );
}
