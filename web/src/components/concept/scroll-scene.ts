'use client';

import { useEffect, useRef, type RefObject } from 'react';

export type Motion = typeof import('./gsap');
/** What a scene's setup may hand back: a cleanup run when the component unmounts. */
type Cleanup = void | (() => void);

/**
 * GSAP arrives as its own chunk, out of the page's first JavaScript. The download starts as soon as a page with a scene
 * runs this module (in parallel with hydration, not after it), so the pinned scenes are ready about as early as before.
 */
let motion: Promise<Motion> | undefined;
const loadMotion = (): Promise<Motion> => (motion ??= import('./gsap'));
if (typeof window !== 'undefined') void loadMotion();

/**
 * Runs a GSAP scene for a component once GSAP has loaded. Everything the setup creates (tweens, ScrollTriggers,
 * matchMedia blocks) is collected in a gsap.context scoped to `scope` and reverted on unmount, like @gsap/react's
 * useGSAP — but GSAP is not part of the page's first JavaScript, so the page becomes interactive sooner (TBT).
 * Until it loads, the markup shows its static, CSS-only state (the hero dot, the plain story list).
 */
export function useScrollScene(scope: RefObject<HTMLElement | null>, setup: (motion: Motion) => Cleanup) {
  const latestSetup = useRef(setup);
  useEffect(() => {
    latestSetup.current = setup;
  });
  useEffect(() => {
    let unmounted = false;
    let revert: (() => void) | undefined;
    loadMotion().then((motion) => {
      const el = scope.current;
      if (unmounted || !el) return;
      const ctx = motion.gsap.context(() => latestSetup.current(motion), el);
      revert = () => ctx.revert();
    });
    return () => {
      unmounted = true;
      revert?.();
    };
  }, [scope]);
}
