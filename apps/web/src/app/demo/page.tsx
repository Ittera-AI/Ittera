import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import GrainOverlay from "@/components/ui/GrainOverlay";
import AuthModal from "@/components/auth/AuthModal";
import ThemeToggle from "@/components/ui/ThemeToggle";
import GridLines from "@/components/landing/GridLines";
import Footer from "@/components/layout/Footer";
import DemoWorkspace from "@/components/demo/DemoWorkspace";

/*
 * /demo: the product, not a page about it. A slim bar, one line of intro,
 * then the six-step workspace with sample data, and one way out.
 */
export default function DemoPage() {
  return (
    <div className="landing min-h-screen overflow-x-clip">
      <GridLines />
      <GrainOverlay />
      <AuthModal />

      <header className="l-nav" data-scrolled="true">
        <div className="l-shell flex h-16 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3" aria-label="Back to the Ittera home page">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span
              className="uppercase leading-none text-[22px]"
              style={{
                fontFamily: "var(--font-display), 'Arial Narrow', sans-serif",
                fontVariationSettings: '"wdth" 62, "wght" 800',
                letterSpacing: "-0.02em",
                color: "var(--l-ink)",
              }}
            >
              Ittera
            </span>
          </Link>
          <p className="t-xs max-md:hidden">
            <span className="t-accent">●</span> Live demo · sample data
          </p>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link href="/#waitlist" className="l-btn l-btn--solid l-btn--sm">
              Join waitlist
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-[1]">
        <section className="l-shell pt-[calc(64px+32px)] pb-6 md:pt-[calc(64px+5vh)] md:pb-8">
          <p className="t-xs">
            <span className="t-accent">[Demo]</span> No account needed
          </p>
          <h1 className="t-l mt-4">Run a week in Ittera</h1>
        </section>

        <DemoWorkspace />

        <section className="l-shell py-[var(--l-section)]">
          <div className="l-grid items-end gap-y-8 l-rule-t pt-10">
            <h2 className="t-l col-span-12 md:col-span-8">Your strategy starts here.</h2>
            <div className="col-span-12 md:col-start-9 md:col-span-4 flex flex-col gap-3 md:items-end">
              <Link href="/#waitlist" className="l-btn l-btn--solid">
                Claim your spot <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <p className="t-xs t-faint">Free during beta · No credit card</p>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
