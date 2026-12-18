'use client';

import { createContext, useContext, type ReactNode } from 'react';

/**
 * Where the privacy policy lives in this language, or null while the CMS has no text for it (then nothing links to
 * it). Set once in the root layout, read by every lead form's consent line.
 */
const PrivacyHref = createContext<string | null>(null);

export function PrivacyHrefProvider({ href, children }: { href: string | null; children: ReactNode }) {
  return <PrivacyHref.Provider value={href}>{children}</PrivacyHref.Provider>;
}

export const usePrivacyHref = () => useContext(PrivacyHref);
