import type Lenis from "lenis";

/**
 * Page scroll lock for dialogs. Lenis (landing page smooth scroll) moves the
 * page with `window.scrollTo`, so `overflow: hidden` alone doesn't stop it: the
 * running instance is stopped too. Locks nest, so two dialogs can't unlock early.
 */
let lenis: Lenis | null = null;
let locks = 0;
let saved: { overflow: string; gutter: string } | null = null;

export function registerSmoothScroll(instance: Lenis | null) {
  lenis = instance;
  if (instance && locks > 0) instance.stop();
}

export function lockPageScroll() {
  locks += 1;
  if (locks > 1 || typeof document === "undefined") return;
  const html = document.documentElement;
  const hasScrollbar = window.innerWidth > html.clientWidth;
  saved = { overflow: html.style.overflow, gutter: html.style.scrollbarGutter };
  // Keep the scrollbar's space so the page doesn't jump sideways.
  if (hasScrollbar) html.style.scrollbarGutter = "stable";
  html.style.overflow = "hidden";
  lenis?.stop();
}

export function unlockPageScroll() {
  if (locks === 0) return;
  locks -= 1;
  if (locks > 0 || typeof document === "undefined") return;
  const html = document.documentElement;
  if (saved) {
    html.style.overflow = saved.overflow;
    html.style.scrollbarGutter = saved.gutter;
  }
  saved = null;
  lenis?.start();
}
