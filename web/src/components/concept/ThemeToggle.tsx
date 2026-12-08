'use client';

import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import type { Locale } from '@/i18n/config';
import { THEME_EVENT } from './events';
import './theme-dark.css';
import './brand-colors.css';

/**
 * Light and dark theme (approved design 27.11). The theme lives on <html data-theme="light|dark">; the colours of
 * the dark variant of every palette are in theme-dark.css, which this module imports, so it ships with ThemeBoot
 * (rendered by the root layout on every page).
 *
 * The site follows the browser / device setting (prefers-color-scheme), also while the page is open. A click on the
 * toggle overrides it, but only for as long as that setting stays the same (client 08.12.2026: «тема не трекає чи є
 * біла тема браузера чи темна» — a choice made once used to pin the theme forever): localStorage keeps
 * '<chosen>@<device theme at that moment>', e.g. 'dark@light'; once the browser switches (now or by the next visit),
 * the choice is dropped and the site follows the browser again. Picking the same theme as the browser stores nothing.
 * Old values without '@' (before 08.12) are dropped too.
 */
export type Theme = 'light' | 'dark';
const KEY = 'bp-theme';

/**
 * Inline script for the start of <body>: puts the theme on <html> before the first paint, so a dark page never
 * flashes white. Tiny and self-contained; the CSP allows inline scripts (Next.js needs them anyway).
 */
export const themeBootScript = `try{var d=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light',t=d,v=localStorage.getItem('${KEY}');if(v){var p=v.split('@');if((p[0]==='light'||p[0]==='dark')&&p[1]===d)t=p[0];else localStorage.removeItem('${KEY}')}document.documentElement.setAttribute('data-theme',t)}catch(e){}`;

/** The browser / device theme now. */
function deviceTheme(): Theme {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** The visitor's choice, if it was made under the browser theme that is on now (else it is dropped). */
function stored(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    if (!v) return null;
    const [t, under] = v.split('@');
    if ((t === 'light' || t === 'dark') && under === deviceTheme()) return t;
    localStorage.removeItem(KEY);
    return null;
  } catch {
    return null;
  }
}

/** Remember a choice: only when it differs from the browser theme (otherwise simply follow the browser). */
function remember(t: Theme) {
  try {
    const d = deviceTheme();
    if (t === d) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, `${t}@${d}`);
  } catch {}
}

function apply(t: Theme) {
  document.documentElement.setAttribute('data-theme', t);
  window.dispatchEvent(new Event(THEME_EVENT));
}

const noop = () => () => {};

/** The theme to show now: the visitor's choice, else the device setting (same rule as the boot script). */
function currentTheme(): Theme {
  return stored() ?? deviceTheme();
}

/**
 * Render once, first inside <body> (root layout). On the server it outputs the boot script; in the browser it keeps
 * following the browser setting: when that changes, it wins over an earlier click on the toggle.
 *
 * A language switch (/uk → /en) is a client navigation to another instance of the root layout `[locale]/layout.tsx`:
 * React 19 remounts <html>, removing every attribute it didn't render — incl. data-theme — and the inline boot
 * script doesn't run again. So ThemeBoot puts the theme back on mount, in a layout effect (before the browser
 * paints, no white flash) — the same as PaletteBoot does for data-palette (04.12).
 */
export function ThemeBoot() {
  const serverHtml = useSyncExternalStore(noop, () => false, () => true); // true on the server and during hydration
  useLayoutEffect(() => {
    if (document.documentElement.getAttribute('data-theme') !== currentTheme()) apply(currentTheme());
  }, []);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const follow = () => {
      try { localStorage.removeItem(KEY); } catch {}
      apply(mq.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', follow);
    return () => mq.removeEventListener('change', follow);
  }, []);
  return serverHtml ? <script id="theme-boot" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeBootScript }} /> : null;
}

const TEXT: Record<Locale, { toDark: string; toLight: string }> = {
  uk: { toDark: 'Увімкнути темну тему', toLight: 'Увімкнути світлу тему' },
  en: { toDark: 'Switch to dark theme', toLight: 'Switch to light theme' },
};

/**
 * Header button: a moon in the light theme, a sun in the dark one. Put it into SiteHeader's `.bar-end`, before the
 * language switcher; it stays visible on phones too.
 */
export default function ThemeToggle({ locale, labels }: { locale: Locale; labels?: Partial<(typeof TEXT)['uk']> }) {
  const theme = useSyncExternalStore(
    (onChange) => {
      window.addEventListener(THEME_EVENT, onChange);
      return () => window.removeEventListener(THEME_EVENT, onChange);
    },
    () => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'),
    () => null,
  );
  const text = { ...(TEXT[locale] ?? TEXT.uk), ...labels };
  const dark = theme === 'dark';
  const label = dark ? text.toLight : text.toDark;
  const toggle = () => {
    const next: Theme = dark ? 'light' : 'dark';
    remember(next);
    apply(next);
  };
  return (
    // Until hydration the theme is unknown on the server: both icons are rendered and CSS shows the right one.
    <button type="button" className="theme-btn" onClick={toggle} aria-label={theme ? label : text.toDark} title={theme ? label : undefined}>
      <svg className="theme-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
      </svg>
      <svg className="theme-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    </button>
  );
}
