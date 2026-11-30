'use client';

import { useParams } from 'next/navigation';
import { ViewTransition } from 'react';
import { isLocale, type Locale } from '@/i18n/config';
import './page-loader.css';

// loading.tsx files receive no params, so the text is picked from the URL on the client.
const LABEL: Record<Locale, string> = {
  uk: 'Завантаження…',
  en: 'Loading…',
};

/**
 * Route loading state (every `loading.tsx`): daisyUI «ring» loader on a full-screen overlay that covers the header and
 * the footer too and slightly blurs them (design 30.11). An in-flow spacer keeps the footer below, so the page behind
 * doesn't jump. Appears after a short delay, so fast loads never flash it, and fades out through a view transition
 * when the page arrives. Only daisyUI's `loading` component is compiled in (globals.css), nothing else from the library.
 * Rendered inside <main>, which has no transform/filter ancestors, so `position: fixed` covers the viewport.
 */
export default function PageLoader() {
  const { locale } = useParams<{ locale?: string }>();
  return (
    <ViewTransition exit="loader-out" default="none">
      <div className="page-loader-space">
        <div role="status" aria-live="polite" className="page-loader">
          <span className="loading loading-ring loading-xl" aria-hidden="true" />
          <span className="page-loader-text">{LABEL[locale && isLocale(locale) ? locale : 'uk']}</span>
        </div>
      </div>
    </ViewTransition>
  );
}
