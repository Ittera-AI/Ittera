"use client";

import type { RefObject } from "react";
import { DESKTOP, MOTION_OK, canAnimate, gsap, useGSAP } from "@/lib/landing-motion";

export type SceneContext = { isDesktop: boolean };

/**
 * Runs a section's scroll scene only when motion is allowed, scoped to the
 * section so selectors stay local, and reverts everything on unmount or
 * when the reduced-motion / breakpoint conditions change.
 */
export function useLandingScene(
  scope: RefObject<HTMLElement | null>,
  // May return a cleanup for anything GSAP does not revert itself (event listeners).
  build: (ctx: SceneContext) => void | (() => void),
  dependencies: unknown[] = [],
) {
  useGSAP(
    () => {
      if (!canAnimate()) return;
      const mm = gsap.matchMedia();
      mm.add(
        { motion: MOTION_OK, desktop: DESKTOP },
        (context) => {
          const { motion, desktop } = context.conditions as { motion: boolean; desktop: boolean };
          if (!motion) return;
          return build({ isDesktop: desktop });
        },
      );
    },
    { scope, dependencies },
  );
}
