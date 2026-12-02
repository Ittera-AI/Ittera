"use client";

import { motion } from "framer-motion";
import { useTheme } from "@/context/ThemeContext";

/*
 * Square light/dark switch in the landing style: a 1px track with both icons
 * and an ink block that slides over the active one. Colours come from the
 * landing tokens, falling back to the app tokens outside `.landing`.
 */
const INK = "var(--l-ink, var(--foreground))";
const BG = "var(--l-bg, var(--background))";
const RULE = "var(--l-rule-soft, var(--border))";
const FAINT = "var(--l-faint, var(--muted-foreground))";

function Sun({ color }: { color: string }) {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="4" stroke={color} strokeWidth="2" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" stroke={color} strokeWidth="2" strokeLinecap="square" />
    </svg>
  );
}

function Moon({ color }: { color: string }) {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" stroke={color} strokeWidth="2" strokeLinejoin="miter" />
    </svg>
  );
}

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
      aria-pressed={isDark}
      className="relative grid h-8 w-[60px] shrink-0 cursor-pointer grid-cols-2 place-items-center"
      style={{ border: `1px solid ${RULE}`, background: "transparent" }}
    >
      <motion.span
        aria-hidden="true"
        className="absolute top-[3px] bottom-[3px] w-[26px]"
        style={{ background: INK, left: 3 }}
        initial={false}
        animate={{ x: isDark ? 26 : 0 }}
        transition={{ type: "spring", stiffness: 520, damping: 38 }}
      />
      <span className="relative z-[1] grid place-items-center">
        <Sun color={isDark ? FAINT : BG} />
      </span>
      <span className="relative z-[1] grid place-items-center">
        <Moon color={isDark ? BG : FAINT} />
      </span>
    </button>
  );
}
