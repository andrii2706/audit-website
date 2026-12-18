import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrivacyPage } from '@/lib/strapi';

const pages: Record<string, PrivacyPage | null> = {};
vi.mock('@/lib/strapi', async (orig) => ({
  ...(await orig<typeof import('@/lib/strapi')>()),
  getPrivacyPage: async (locale: string) => pages[locale] ?? null,
  getAllServices: async () => [],
  getArticles: async () => [],
  getNews: async () => [],
}));
const { hasBlocksText, privacyHref, privacyLocales } = await import('@/lib/privacy');
const { default: PrivacyLayout } = await import('@/app/[locale]/privacy/layout');
const { default: PrivacyPageView, generateMetadata } = await import('@/app/[locale]/privacy/page');
const { default: sitemap } = await import('@/app/sitemap');

const para = (text: string) => ({ type: 'paragraph', children: [{ type: 'text', text }] });
const withText: PrivacyPage = { title: 'Політика', content: [para('Ми збираємо імʼя, телефон та e-mail.')] };
const empty: PrivacyPage = { title: 'Політика', content: [para('   ')] };
const params = (locale: string) => ({ params: Promise.resolve({ locale }) });
const NOT_FOUND = /NEXT_HTTP_ERROR_FALLBACK;404/;

beforeEach(() => {
  for (const k of Object.keys(pages)) delete pages[k];
});

describe('privacy policy: text check', () => {
  it('counts only visible text, nested lists included', () => {
    expect(hasBlocksText([para('Текст')])).toBe(true);
    expect(hasBlocksText([{ type: 'list', children: [{ type: 'list-item', children: [{ type: 'text', text: 'Пункт' }] }] }])).toBe(true);
    expect(hasBlocksText([para(''), para(' \n ')])).toBe(false);
    expect(hasBlocksText(null)).toBe(false);
    expect(hasBlocksText(undefined)).toBe(false);
  });
});

describe('privacy policy: link and languages', () => {
  it('links to the page only in a language that has text', async () => {
    pages.uk = withText;
    pages.en = empty;
    expect(await privacyHref('uk')).toBe('/uk/privacy');
    expect(await privacyHref('en')).toBeNull();
    expect(await privacyLocales()).toEqual(['uk']);
  });
  it('has no link and no languages while the CMS has no entry', async () => {
    expect(await privacyHref('uk')).toBeNull();
    expect(await privacyLocales()).toEqual([]);
  });
});

describe('privacy policy: route', () => {
  it('answers 404 before streaming while the text is empty (layout) and from the page itself', async () => {
    pages.uk = empty;
    await expect(PrivacyLayout({ children: null, ...params('uk') })).rejects.toThrow(NOT_FOUND);
    await expect(PrivacyPageView(params('uk'))).rejects.toThrow(NOT_FOUND);
    await expect(PrivacyLayout({ children: null, ...params('de') })).rejects.toThrow(NOT_FOUND);
  });
  it('renders once the CMS has the text, with hreflang only for the languages that have it', async () => {
    pages.uk = withText;
    await expect(PrivacyLayout({ children: 'ok', ...params('uk') })).resolves.toBe('ok');
    await expect(PrivacyPageView(params('uk'))).resolves.toBeTruthy();
    const meta = await generateMetadata(params('uk'));
    expect(meta.title).toMatchObject({ absolute: expect.stringContaining('Політика') });
    expect(Object.keys(meta.alternates?.languages ?? {})).toEqual(['uk', 'x-default']);
  });
});

describe('privacy policy: sitemap', () => {
  const privacyUrls = async () => (await sitemap()).filter((e) => e.url.endsWith('/privacy')).map((e) => e.url);

  it('leaves the page out while it has no text', async () => {
    expect(await privacyUrls()).toEqual([]);
  });
  it('lists it only in the languages that have text', async () => {
    pages.uk = withText;
    expect(await privacyUrls()).toEqual([expect.stringMatching(/\/uk\/privacy$/)]);
    pages.en = withText;
    expect(await privacyUrls()).toHaveLength(2);
  });
});
