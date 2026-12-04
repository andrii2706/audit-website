'use client';

import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Locale } from '@/i18n/config';
import { platformOf, type Platform } from './MapLink';
import './route-sheet.css';

const TEXT: Record<Locale, { apple: string; other: string; otherHint: string; cancel: string }> = {
  uk: { apple: 'Apple Карти', other: 'Інший навігатор', otherHint: 'вибір на телефоні', cancel: 'Скасувати' },
  en: { apple: 'Apple Maps', other: 'Other navigation app', otherHint: 'choose on your phone', cancel: 'Cancel' },
};

export type RouteHrefs = { google: string; apple: string; geo: string; waze: string };
type Choice = { key: string; label: string; hint?: string; href: string };

/**
 * Navigation apps offered on a phone (client's request 04.12: the visitor picks the app, the same on iPhone and
 * Android). iOS gives websites no system chooser of map apps, so the site shows its own: Apple Maps (always on an
 * iPhone), Google Maps, Waze. Android also gets «Other navigation app» = a `geo:` link, for which the system shows
 * its own chooser of every installed map app. All links are universal (https) except `geo:`, so a missing app
 * opens its web version instead of an error.
 */
export function routeChoices(platform: Platform, h: RouteHrefs, locale: Locale): Choice[] {
  const t = TEXT[locale] ?? TEXT.uk;
  const google = { key: 'google', label: 'Google Maps', href: h.google };
  const waze = { key: 'waze', label: 'Waze', href: h.waze };
  if (platform === 'ios') return [{ key: 'apple', label: t.apple, href: h.apple }, google, waze];
  if (platform === 'android') return [google, waze, { key: 'geo', label: t.other, hint: t.otherHint, href: h.geo }];
  return [google, waze];
}

/**
 * «Get directions». Desktop: Google Maps in a new tab. Phones and tablets: a bottom sheet with the navigation apps
 * (native <dialog>: Esc, focus trap and focus return for free; portalled to <body>, see MobileMenu). The server
 * renders the desktop link, so without JavaScript or before hydration the link still works.
 */
export default function RouteLink({
  hrefs, locale, title, subtitle, className, children,
}: { hrefs: RouteHrefs; locale: Locale; title: string; subtitle?: string | null; className?: string; children: ReactNode }) {
  const [platform, setPlatform] = useState<Platform>('desktop');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const t = TEXT[locale] ?? TEXT.uk;

  useEffect(() => {
    // Deferred like NavProgress: no synchronous setState inside the effect (react-hooks lint).
    const id = setTimeout(() => setPlatform(platformOf()), 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    const d = ref.current;
    if (!open || !d) return;
    if (typeof d.showModal === 'function' && !d.open) d.showModal();
    else d.setAttribute('open', '');
    // A modal <dialog> doesn't stop the page behind it from scrolling on iOS.
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => { root.style.overflow = before; };
  }, [open]);

  const desktop = platform === 'desktop';
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (desktop || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setOpen(true);
  };
  const close = () => {
    const d = ref.current;
    if (d?.open && typeof d.close === 'function') d.close();
    setOpen(false);
  };

  return (
    <>
      <a
        href={hrefs.google}
        className={className}
        target={desktop ? '_blank' : undefined}
        rel="noopener noreferrer"
        onClick={onClick}
        aria-haspopup={desktop ? undefined : 'dialog'}
      >
        {children}
      </a>
      {open &&
        createPortal(
          <dialog
            ref={ref}
            className="route-sheet"
            aria-labelledby={titleId}
            onClose={() => setOpen(false)}
            onCancel={() => setOpen(false)}
            // A tap on the dimmed backdrop (the <dialog> box itself, outside the panel) closes the sheet.
            onClick={(e) => { if (e.target === e.currentTarget) close(); }}
          >
            <div className="rs-panel">
              <span className="rs-grip" aria-hidden="true" />
              <p id={titleId} className="rs-title">{title}</p>
              {subtitle && <p className="rs-sub">{subtitle}</p>}
              <ul className="rs-list">
                {routeChoices(platform, hrefs, locale).map((c) => (
                  <li key={c.key}>
                    {/* Same tab: a new tab would be left empty when the phone hands the link to the app. */}
                    <a className="rs-item" href={c.href} rel="noopener noreferrer" onClick={() => setTimeout(close, 0)}>
                      <svg className="rs-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21z" />
                        <circle cx="12" cy="9.5" r="2.5" />
                      </svg>
                      <span className="rs-text">
                        <span className="rs-label">{c.label}</span>
                        {c.hint && <span className="rs-hint">{c.hint}</span>}
                      </span>
                      <svg className="rs-arr" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                        <path d="M7 17L17 7M9 7h8v8" />
                      </svg>
                    </a>
                  </li>
                ))}
              </ul>
              <button type="button" className="rs-cancel" onClick={close}>{t.cancel}</button>
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
