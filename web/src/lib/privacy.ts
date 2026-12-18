import { locales, type Locale } from '@/i18n/config';
import { getPrivacyPage, type Blocks, type PrivacyPage } from '@/lib/strapi';

/**
 * The privacy policy page exists only once its text is in the CMS (from the client or their lawyer, never invented):
 * until then `/{locale}/privacy` is a 404, nothing links to it and the sitemap leaves it out.
 */

/** True when rich text holds visible text (an empty paragraph an editor left behind doesn't count). */
export function hasBlocksText(blocks: Blocks | undefined): boolean {
  const hasText = (node: unknown): boolean => {
    if (!node || typeof node !== 'object') return false;
    const { text, children } = node as { text?: unknown; children?: unknown };
    if (typeof text === 'string' && text.trim()) return true;
    return Array.isArray(children) && children.some(hasText);
  };
  return (blocks ?? []).some(hasText);
}

/** The page has something to show in this language. */
export const hasPrivacyContent = (page: PrivacyPage | null): page is PrivacyPage => hasBlocksText(page?.content);

/** Link target of the policy in `locale`, or null while that language has no text. */
export async function privacyHref(locale: Locale): Promise<string | null> {
  return hasPrivacyContent(await getPrivacyPage(locale)) ? `/${locale}/privacy` : null;
}

/** Languages the policy has text in (sitemap, hreflang). */
export async function privacyLocales(): Promise<Locale[]> {
  const pages = await Promise.all(locales.map(getPrivacyPage));
  return locales.filter((_, i) => hasPrivacyContent(pages[i]));
}
