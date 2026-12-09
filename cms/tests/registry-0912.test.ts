import { describe, expect, it } from 'vitest';
import uk from '../src/seed/content/uk';
import en from '../src/seed/content/en';
import { LEGACY } from '../src/seed/legacy';
import { md } from '../src/seed/md';
import {
  INSURANCE_ITEM,
  QUALITY_ORDER_ITEM,
  SHIPPED_REGISTRY_TITLE,
  insuranceShort,
  qualityOrder2026,
  registryHeading,
  replaceListItem,
} from '../src/seed/content-updates/registry-0912';

const LOCALES = ['uk', 'en'] as const;

/** One About page per locale, as `docs[locale]`; records every update. */
function fakeAbout(docs: Record<string, any>) {
  const updates: { locale: string; data: any; status?: string }[] = [];
  const strapi = {
    contentType: () => ({ options: { draftAndPublish: true } }),
    documents: () => ({
      findFirst: async ({ locale }: any) => docs[locale] ?? null,
      update: async ({ locale, data, status }: any) => { updates.push({ locale, data, status }); },
    }),
  };
  return { strapi: strapi as any, updates };
}

const items = (blocks: any[]) =>
  blocks.filter((b) => b.type === 'list').flatMap((b) => b.children.map((i: any) => i.children.map((c: any) => c.text).join('')));

/** The requisites as shipped: the seed's with the two new items turned back into the old ones. */
const shippedRequisites = (locale: (typeof LOCALES)[number]) =>
  [INSURANCE_ITEM, QUALITY_ORDER_ITEM].reduce(
    (blocks, change) => replaceListItem(blocks, change.fresh[locale], change.old[locale]),
    LEGACY[locale].about.requisites as any[],
  );

describe('seed: register section and requisites (client 09.12.2026)', () => {
  it('titles the register section by the register number', () => {
    expect(uk.about.registryTitle).toBe('Номер в реєстрі аудиторів та САД 4463');
    expect(en.about.registryTitle).toBe('No. 4463 in the Register of Auditors and Audit Entities');
  });

  it('lists only the short insurance line and the 2026 quality order in the requisites', () => {
    for (const locale of LOCALES) {
      const list = items(LEGACY[locale].about.requisites);
      expect(list).toContain(INSURANCE_ITEM.fresh[locale]);
      expect(list).toContain(QUALITY_ORDER_ITEM.fresh[locale]);
      expect(list).not.toContain(INSURANCE_ITEM.old[locale]);
      expect(list).not.toContain(QUALITY_ORDER_ITEM.old[locale]);
    }
    const all = JSON.stringify([LEGACY.uk.about, LEGACY.en.about]);
    for (const gone of ['Брокбізнес', 'Brokbusiness', '1-кя', '25-кя', '1-kja', '03.02.2023', '15.04.2024']) expect(all).not.toContain(gone);
  });
});

describe('content update: registry heading', () => {
  it('renames the shipped heading in both languages and publishes it', async () => {
    const { strapi, updates } = fakeAbout({
      uk: { documentId: 'a', registryTitle: SHIPPED_REGISTRY_TITLE.uk },
      en: { documentId: 'a', registryTitle: SHIPPED_REGISTRY_TITLE.en },
    });
    expect(await registryHeading(strapi)).toEqual(['uk: registry heading', 'en: registry heading']);
    expect(updates).toEqual([
      { locale: 'uk', data: { registryTitle: uk.about.registryTitle }, status: 'published' },
      { locale: 'en', data: { registryTitle: en.about.registryTitle }, status: 'published' },
    ]);
  });

  it('keeps an editor’s heading', async () => {
    const { strapi, updates } = fakeAbout({ uk: { documentId: 'a', registryTitle: 'Свій заголовок' } });
    expect(await registryHeading(strapi)).toEqual(['nothing to change']);
    expect(updates).toEqual([]);
  });
});

describe('content updates: requisites items', () => {
  it('turns the shipped requisites into the seed’s, item by item', async () => {
    const docs = Object.fromEntries(LOCALES.map((l) => [l, { documentId: 'a', requisites: shippedRequisites(l) }]));
    const { strapi, updates } = fakeAbout(docs);
    expect(await insuranceShort(strapi)).toEqual(['uk: insurance item shortened', 'en: insurance item shortened']);
    for (const u of updates) docs[u.locale].requisites = u.data.requisites;
    expect(await qualityOrder2026(strapi)).toEqual(['uk: quality order 36-кя', 'en: quality order 36-кя']);
    for (const u of updates.slice(2)) docs[u.locale].requisites = u.data.requisites;
    for (const locale of LOCALES) expect(docs[locale].requisites).toEqual(LEGACY[locale].about.requisites);
    expect(updates.every((u) => u.status === 'published')).toBe(true);
  });

  it('changes nothing where the items were edited or are already new', async () => {
    const edited = md('- Свій текст про страхування.\n- Свій текст про перевірку;');
    const { strapi, updates } = fakeAbout({
      uk: { documentId: 'a', requisites: edited },
      en: { documentId: 'a', requisites: LEGACY.en.about.requisites },
    });
    expect(await insuranceShort(strapi)).toEqual(['nothing to change']);
    expect(await qualityOrder2026(strapi)).toEqual(['nothing to change']);
    expect(updates).toEqual([]);
  });

  it('copes with a missing About page', async () => {
    const { strapi } = fakeAbout({});
    expect(await insuranceShort(strapi)).toEqual(['nothing to change']);
    expect(await registryHeading(strapi)).toEqual(['nothing to change']);
  });
});
