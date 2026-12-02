"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X, LogOut } from "lucide-react";
import { NAV_LINKS } from "@/lib/constants";
import { useAuth } from "@/context/AuthContext";
import ThemeToggle from "@/components/ui/ThemeToggle";

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 shrink-0" aria-label="Ittera home">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 2L14.5 9L21 12L14.5 15L12 22L9.5 15L3 12L9.5 9L12 2Z" fill="var(--l-ink)" />
      </svg>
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
  );
}

export default function Navbar() {
  const { user, openAuth, signOut } = useAuth();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState("");
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Active section: the first visible in-page section below the bar.
  useEffect(() => {
    const sectionIds = NAV_LINKS.filter((l) => l.href.startsWith("#")).map((l) => l.href.slice(1));
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        });
        setActiveSection(sectionIds.find((id) => visible.has(id)) ?? "");
      },
      { rootMargin: "-64px 0px -45% 0px", threshold: 0 },
    );
    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!userMenuOpen) return;
    const close = () => setUserMenuOpen(false);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [userMenuOpen]);

  const renderLink = (link: (typeof NAV_LINKS)[number], className: string, onClick?: () => void) => {
    const isPageLink = !link.href.startsWith("#");
    const isActive = !isPageLink && activeSection === link.href.slice(1);
    const props = { className, onClick, "aria-current": isActive ? ("true" as const) : undefined };
    return isPageLink ? (
      <Link key={link.href} href={link.href} {...props}>{link.label}</Link>
    ) : (
      <a key={link.href} href={link.href} {...props}>{link.label}</a>
    );
  };

  return (
    <>
      <header className="l-nav" data-scrolled={scrolled || mobileOpen}>
        <nav className="l-shell flex h-16 items-center justify-between gap-6">
          <Logo />

          <div className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((link) => renderLink(link, "l-nav__link"))}
          </div>

          <div className="hidden md:flex items-center gap-2">
            <ThemeToggle />
            {user ? (
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  aria-expanded={userMenuOpen}
                  className="l-btn l-btn--sm"
                >
                  <span className="grid h-5 w-5 place-items-center bg-[var(--l-ink)] text-[9px] text-[var(--l-bg)]">
                    {user.initials}
                  </span>
                  <span className="max-w-[110px] truncate normal-case">{user.name}</span>
                </button>
                <AnimatePresence>
                  {userMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 top-full mt-2 w-56 border border-[var(--l-rule)] bg-[var(--l-bg)]"
                    >
                      <div className="p-3 border-b border-[var(--l-rule-soft)]">
                        <p className="t-s t-s-strong truncate">{user.name}</p>
                        <p className="t-xs truncate normal-case mt-1">{user.email}</p>
                      </div>
                      <Link
                        href="/dashboard"
                        onClick={() => setUserMenuOpen(false)}
                        className="t-xs flex px-3 py-3 hover:bg-[var(--l-ink)] hover:text-[var(--l-bg)]"
                      >
                        Workspace
                      </Link>
                      <button
                        type="button"
                        onClick={() => { signOut(); setUserMenuOpen(false); }}
                        className="t-xs flex w-full items-center gap-2 px-3 py-3 border-t border-[var(--l-rule-soft)] hover:bg-[var(--l-ink)] hover:text-[var(--l-bg)]"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Sign out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <>
                <button type="button" onClick={() => openAuth("signin")} className="l-nav__link">
                  Sign in
                </button>
                <button type="button" onClick={() => openAuth("signup")} className="l-btn l-btn--solid l-btn--sm">
                  Join waitlist
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="md:hidden l-btn l-btn--sm px-3"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </nav>
      </header>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-x-0 top-16 z-40 md:hidden border-b border-[var(--l-rule-soft)] bg-[var(--l-bg)]"
          >
            <div className="l-shell flex flex-col py-4">
              {NAV_LINKS.map((link) =>
                renderLink(link, "t-xs py-4 border-b border-[var(--l-rule-soft)]", () => setMobileOpen(false)),
              )}
              <div className="flex items-center justify-between py-4 border-b border-[var(--l-rule-soft)]">
                <span className="t-xs">Theme</span>
                <ThemeToggle />
              </div>
              <div className="flex flex-col gap-2 pt-4">
                {user ? (
                  <>
                    <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="l-btn">
                      Open workspace
                    </Link>
                    <button
                      type="button"
                      onClick={() => { signOut(); setMobileOpen(false); }}
                      className="l-btn"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => { openAuth("signin"); setMobileOpen(false); }} className="l-btn">
                      Sign in
                    </button>
                    <button
                      type="button"
                      onClick={() => { openAuth("signup"); setMobileOpen(false); }}
                      className="l-btn l-btn--solid"
                    >
                      Join waitlist
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
