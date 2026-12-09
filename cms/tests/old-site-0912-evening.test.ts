import { describe, expect, it } from 'vitest';
import { LEGACY } from '../src/seed/legacy';
import { md } from '../src/seed/md';
import { seoFor } from '../src/seed/seo';
import {
  businessPlanText,
  capitalMarketsService,
  diiaCityAdvantages,
  SHIPPED_BUSINESS_PLANS,
  SHIPPED_CAPITAL_MARKETS,
  SHIPPED_DIIA_CITY,
} from '../src/seed/content-updates/old-site-0912-evening';

/** One service document per locale, as `docs[locale]`; records every update. */
function fakeDocs(docs: Record<string, any>) {
  const updates: { locale: string; data: any }[] = [];
  const strapi = {
    contentType: () => ({ options: { draftAndPublish: false } }),
    documents: () => ({
      findFirst: async ({ locale }: any) => docs[locale] ?? null,
      update: async ({ locale, data }: any) => { updates.push({ locale, data }); },
    }),
  };
  return { strapi: strapi as any, updates };
}

const list = (...items: string[]) => md(items.map((t) => `- ${t}`).join('\n'))[0];
const para = (text: string) => md(text)[0];
const texts = (block: any) => block.children.map((item: any) => item.children.map((c: any) => c.text).join(''));

describe('seed: client edits of 09.12.2026 (evening)', () => {
  it('ends the Дія Сіті advantages with the risk item and starts them with the client’s sentence', () => {
    const uk = LEGACY.uk.serviceExtras['perevirka-zvitu-diia-city'];
    const items = texts(uk.at(-1));
    expect(items).toHaveLength(3);
    expect(items[0]).toBe('На вас працює команда сертифікованих аудиторів компанії з 15 річним досвідом, яка має право проводити такі перевірки відповідно до Закону;');
    expect(items[2]).toMatch(/інформації\.$/);
    expect(texts(LEGACY.en.serviceExtras['perevirka-zvitu-diia-city'].at(-1))).toHaveLength(3);
  });

  it('keeps only the business-plan help in «Розробка бізнес-планів»', () => {
    const uk = LEGACY.uk.newServices['rozrobka-biznes-planiv'];
    expect(uk.excerpt).toBe('Допомога з розробкою бізнес плану, його аналіз, розрахунок прогнозу доходів та витрат інвестпроекту.');
    expect(uk.body).toHaveLength(1);
    expect(texts(uk.body[0])).toEqual(['Допомога з розробкою бізнес плану;', 'Його аналіз;', 'Розрахунок прогнозу доходів та витрат інвестпроекту.']);
    expect(LEGACY.en.newServices['rozrobka-biznes-planiv'].body).toHaveLength(1);
  });

  it('renames service 13 and puts the sentence on whom we audit into its excerpt and text', () => {
    for (const locale of ['uk', 'en'] as const) {
      const s = LEGACY[locale].newServices['audyt-dlia-nktspfr'];
      expect(s.body).toContainEqual(para(s.excerpt));
      expect(s.body.some((b: any) => b.type === 'paragraph' && b.children[0].text === SHIPPED_CAPITAL_MARKETS.whom[locale].lead)).toBe(false);
    }
    expect(LEGACY.uk.newServices['audyt-dlia-nktspfr'].title).toBe('Аудит для ринку капіталів та ринку фінансових послуг');
    expect(LEGACY.uk.newServices['audyt-dlia-nktspfr'].excerpt).toBe('Проведемо аудит професійних учасників ринку капіталу, КУА, інвестиційних компаній, КІФ, ІСІ, лізингових та фінансових компаній.');
    expect(seoFor('en', 'audyt-dlia-nktspfr')!.metaTitle.length).toBeLessThanOrEqual(70);
  });

  it('has no search titles for the removed pre-sale audit', () => {
    expect(seoFor('uk', 'peredprodazhnyi-audyt')).toBeNull();
    expect(seoFor('en', 'peredprodazhnyi-audyt')).toBeNull();
  });
});

describe('2026-12-09 evening content updates', () => {
  it('swaps the shipped Дія Сіті advantages list for the seed’s, keeps the other blocks and an editor’s list', async () => {
    const intro = para('Вступ.');
    const heading = md('### Ваші переваги:')[0];
    const f = fakeDocs({
      uk: { documentId: 's', description: [intro, heading, list(...SHIPPED_DIIA_CITY.shipped.uk)] },
      en: { documentId: 's', description: [list('An editor wrote this.')] },
    });
    expect(await diiaCityAdvantages(f.strapi)).toEqual(['uk: advantages list']);
    expect(f.updates).toEqual([{ locale: 'uk', data: { description: [intro, heading, LEGACY.uk.serviceExtras['perevirka-zvitu-diia-city'].at(-1)] } }]);
    expect(await diiaCityAdvantages(fakeDocs({}).strapi)).toEqual(['nothing to change']);
  });

  it('replaces the shipped business-plan excerpt and text, each only while unchanged', async () => {
    const f = fakeDocs({
      uk: { documentId: 'b', excerpt: SHIPPED_BUSINESS_PLANS.excerpt.uk, description: md(SHIPPED_BUSINESS_PLANS.body.uk) },
      en: { documentId: 'b', excerpt: 'An editor wrote this.', description: md(SHIPPED_BUSINESS_PLANS.body.en) },
    });
    expect(await businessPlanText(f.strapi)).toEqual(['uk: excerpt, description', 'en: description']);
    const fresh = LEGACY.uk.newServices['rozrobka-biznes-planiv'];
    expect(f.updates[0].data).toEqual({ excerpt: fresh.excerpt, description: fresh.body });
    expect(f.updates[1].data).toEqual({ description: LEGACY.en.newServices['rozrobka-biznes-planiv'].body });
    const own = fakeDocs({ uk: { documentId: 'b', excerpt: 'Свій.', description: md('Свій текст.') } });
    expect(await businessPlanText(own.strapi)).toEqual(['nothing to change']);
  });

  it('renames service 13 from either earlier title, rewrites its excerpt, «whom we audit» and English search title', async () => {
    const shipped = (locale: 'uk' | 'en', title: string, seo?: object) => {
      const { lead, items } = SHIPPED_CAPITAL_MARKETS.whom[locale];
      return {
        documentId: 'n',
        title,
        excerpt: SHIPPED_CAPITAL_MARKETS.excerpt[locale],
        description: [para('Перший.'), para(lead), list(...items), para('Останній.')],
        seo,
      };
    };
    const f = fakeDocs({
      uk: shipped('uk', 'Аудит для ринку капіталів та фінансові послуги'),
      en: shipped('en', 'Statutory Audit for the National Securities and Stock Market Commission', { id: 7, metaTitle: 'Audit for capital markets and financial services', metaDescription: 'd' }),
    });
    expect(await capitalMarketsService(f.strapi)).toEqual(['uk: title, excerpt, description', 'en: title, excerpt, description, seo']);
    const uk = LEGACY.uk.newServices['audyt-dlia-nktspfr'];
    expect(f.updates[0].data).toEqual({
      title: uk.title,
      excerpt: uk.excerpt,
      description: [para('Перший.'), para(uk.excerpt), para('Останній.')],
    });
    expect(f.updates[1].data.title).toBe('Audit for the Capital Markets and the Financial Services Market');
    expect(f.updates[1].data.seo).toEqual({ metaTitle: seoFor('en', 'audyt-dlia-nktspfr')!.metaTitle, metaDescription: 'd' });
  });

  it('leaves service 13 alone where an editor wrote their own texts', async () => {
    const own = fakeDocs({
      uk: { documentId: 'n', title: 'Свій заголовок', excerpt: 'Свій.', description: [para('Свій текст.')] },
      en: { documentId: 'n', title: 'Own', excerpt: 'Own.', description: [], seo: { metaTitle: 'Own' } },
    });
    expect(await capitalMarketsService(own.strapi)).toEqual(['nothing to change']);
  });
});
