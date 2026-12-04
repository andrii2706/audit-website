'use client';

import { useEffect, useState, type ReactNode } from 'react';

type Nav = Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'>;
export type Platform = 'ios' | 'android' | 'handheld' | 'desktop';

/**
 * iOS covers every browser on an iPhone/iPad (Chrome, Firefox and Edge for iOS are WebKit too) and iPadOS in desktop
 * mode (it reports itself as a Mac with touch points). `handheld` = any other touch-only device.
 */
export function platformOf(nav: Nav = navigator): Platform {
  if (/iPhone|iPad|iPod/i.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(nav.userAgent)) return 'android';
  return typeof window !== 'undefined' && window.matchMedia?.('(hover: none) and (pointer: coarse)').matches ? 'handheld' : 'desktop';
}

/** Phones and tablets. */
export function isHandheld(nav: Nav = navigator): boolean {
  return platformOf(nav) !== 'desktop';
}

/**
 * External map link («Open in Google Maps»). On desktop it opens in a new tab. On phones and tablets it opens in the
 * same tab: with `target="_blank"` iOS Safari hands the link to the Maps app (or Google's redirect page) and leaves
 * the new tab on `about:invalid#zClosurez`, and Android leaves an empty tab behind. The server renders the desktop
 * variant; the attribute is dropped after hydration, so the markup never mismatches. «Get directions» is RouteLink.
 */
export default function MapLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const [sameTab, setSameTab] = useState(false);
  useEffect(() => {
    // Deferred like NavProgress: no synchronous setState inside the effect (react-hooks lint).
    const id = setTimeout(() => setSameTab(isHandheld()), 0);
    return () => clearTimeout(id);
  }, []);
  return (
    <a href={href} className={className} target={sameTab ? undefined : '_blank'} rel="noopener noreferrer">
      {children}
    </a>
  );
}
