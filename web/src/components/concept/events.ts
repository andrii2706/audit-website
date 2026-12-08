/**
 * Window events and media queries shared by the design's client components. Kept apart from gsap.ts, so components
 * that only send or hear an event (the theme button, the back-to-top button) don't pull GSAP into every page.
 */

/** The light / dark theme changed (ThemeToggle): canvas scenes re-read their colours. */
export const THEME_EVENT = 'bp-theme';

/**
 * The page was moved in one jump by code, not scrolled by the visitor (ScrollToTop): scroll scenes go straight to the
 * state of the new position instead of playing the way there (gsap.ts).
 */
export const JUMP_EVENT = 'bp-jump';

/** Scroll animations run only when the visitor allows motion. */
export const MOTION = '(prefers-reduced-motion: no-preference)';

/** Pinned scenes need a window at least this tall (and motion allowed); otherwise the same markup flows normally. */
export const PIN = '(min-height: 500px) and (prefers-reduced-motion: no-preference)';
