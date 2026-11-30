'use client';

import { useParams } from 'next/navigation';
import { useLayoutEffect, ViewTransition } from 'react';
import { isLocale, type Locale } from '@/i18n/config';
import LoaderOverlay from './LoaderOverlay';
import { routeLoaderMounted } from './route-loading';

// loading.tsx files receive no params, so the text is picked from the URL on the client.
const LABEL: Record<Locale, string> = {
  uk: 'Завантаження…',
  en: 'Loading…',
};

/**
 * Route loading state (every `loading.tsx`): the full-screen ring overlay (LoaderOverlay) plus an in-flow spacer that
 * keeps the footer below, so the page behind doesn't jump. During a client-side navigation NavProgress already shows
 * the same overlay; this one then stays hidden (`:root[data-nav-loading]`) and only tells NavProgress it is mounted,
 * so a single ring runs from the click to the finished page. On a first load (no navigation) it shows itself.
 * Fades out through a view transition when the page arrives. Rendered inside <main>, which has no transform/filter
 * ancestors, so `position: fixed` covers the viewport.
 */
export default function PageLoader() {
  const { locale } = useParams<{ locale?: string }>();
  // Layout effect: registered before NavProgress's passive effect checks whether loading is over.
  useLayoutEffect(() => routeLoaderMounted(), []);
  return (
    <ViewTransition exit="loader-out" default="none">
      <div className="page-loader-space">
        <LoaderOverlay label={LABEL[locale && isLocale(locale) ? locale : 'uk']} />
      </div>
    </ViewTransition>
  );
}
