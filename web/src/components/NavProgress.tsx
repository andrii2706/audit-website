'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import LoaderOverlay from './LoaderOverlay';
import { routeLoaders, subscribeRouteLoaders } from './route-loading';

/** Fire this to show the loader for programmatic navigations (e.g. the language switcher). */
export const NAV_START_EVENT = 'nav:start';

/** Never keep the overlay longer than this if a navigation doesn't finish (error, cancelled). */
const MAX_MS = 15000;

/**
 * Loader during client-side navigation (design 30.11 — replaced the thin top progress bar): the same pulsing ring
 * overlay as the route loading state. Starts on clicks on internal links (or NAV_START_EVENT) and stays until the new
 * route has committed **and** its loading state (PageLoader) is gone, so there is one ring from click to page.
 * While it is up, `<html data-nav-loading>` hides the route's own copy of the overlay.
 */
export default function NavProgress({ label }: { label: string }) {
  const pathname = usePathname();
  const [startedAt, setStartedAt] = useState<string | null>(null); // pathname the navigation started from
  const loaders = useSyncExternalStore(subscribeRouteLoaders, routeLoaders, () => 0);

  useEffect(() => {
    const start = () => setStartedAt(location.pathname);
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest('a');
      if (!a || !a.href || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname) return; // hash links / same page
      start();
    };
    document.addEventListener('click', onClick, true);
    window.addEventListener(NAV_START_EVENT, start);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener(NAV_START_EVENT, start);
    };
  }, []);

  // Done once the route has changed and no loading state is mounted. Checked after the commit with the live count:
  // a loading state mounting in the same commit as the new route registers in its layout effect, after this render.
  useEffect(() => {
    if (startedAt === null || pathname === startedAt || loaders > 0) return;
    const t = window.setTimeout(() => {
      if (routeLoaders() === 0) setStartedAt(null);
    }, 0);
    return () => window.clearTimeout(t);
  }, [pathname, startedAt, loaders]);

  // Safety net for navigations that never finish.
  useEffect(() => {
    if (startedAt === null) return;
    const t = window.setTimeout(() => setStartedAt(null), MAX_MS);
    return () => window.clearTimeout(t);
  }, [startedAt]);

  const active = startedAt !== null;
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (active) root.setAttribute('data-nav-loading', '');
    else root.removeAttribute('data-nav-loading');
  }, [active]);

  return active ? <LoaderOverlay label={label} global /> : null;
}
