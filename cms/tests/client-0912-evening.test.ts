import { describe, expect, it } from 'vitest';
import * as structure from '../src/seed/structure';
import { allServices } from '../src/seed/services-order';
import uk from '../src/seed/content/uk';
import en from '../src/seed/content/en';
import {
  DIIA_CITY_SHIPPED_TITLE,
  FINANCIAL_SECTOR,
  NGO_AUDIENCE,
  PRESALE,
  REORGANISATION_POST,
  diiaCityTitle,
  financialSectorLine,
  ngoNoMonitoring,
  removePresaleAudit,
  reorganisationPostCut,
} from '../src/seed/content-updates/client-0912-evening';

type Doc = Record<string, any> | null;

/** A strapi stand-in: `docs(locale, filters)` answers findFirst; every write is recorded. */
function fakeStrapi(docs: (locale: string | undefined, filters: any) => Doc, homeTiles = 0) {
  const updates: { locale: string; documentId: string; data: any; status?: string }[] = [];
  const deleted: any[] = [];
  const dbWrites: any[] = [];
  const strapi = {
    contentType: () => ({ options: { draftAndPublish: true } }),
    documents: () => ({
      findFirst: async ({ locale, filters }: any) => docs(locale, filters),
      update: async ({ documentId, locale, data, status }: any) => { updates.push({ documentId, locale, data, status }); },
      delete: async (a: any) => { deleted.push(a); },
    }),
    db: {
      query: () => ({
        count: async () => homeTiles,
        updateMany: async (a: any) => { dbWrites.push(a); return { count: 1 }; },
      }),
    },
  };
  return { strapi: strapi as any, updates, deleted, dbWrites };
}

const paragraph = (text: string) => ({ type: 'paragraph', children: [{ type: 'text', text }] });

describe('the seed carries the client edits of 09.12.2026 (evening)', () => {
  it('has the new titles, the new list item and no pre-sale audit', () => {
    expect(uk.services['perevirka-zvitu-diia-city'].title).toBe('Перевірка початкового та річного Звіту про відповідність Резидента Дія Сіті');
    expect(uk.services['due-diligence'].title).toBe('Фінансовий та податковий Due Diligence (Передпродажний аудит)');
    expect(en.services['due-diligence'].title).toBe('Financial and tax due diligence (pre-sale audit)');
    for (const c of [uk, en]) {
      expect(c.services[PRESALE.slug]).toBeUndefined();
      expect(c.services[FINANCIAL_SECTOR.slug].deliverables).not.toContain(FINANCIAL_SECTOR.shipped[c === uk ? 'uk' : 'en']);
    }
    expect(uk.services[FINANCIAL_SECTOR.slug].deliverables).toContain(
      'Аудит для емітентів, професійних учасників ринку капіталів та фінансових компаній: незалежна перевірка емітентів цінних паперів, професійних учасників фондового ринку та фінансових компаній (крім банків).',
    );
    const slugs = allServices().map((s) => s.slug);
    expect(slugs).not.toContain(PRESALE.slug);
    expect([...structure.quickServices, ...structure.audiences.flatMap((a) => a.services)]).not.toContain(PRESALE.slug);
  });
  it('gives home tile 7 to the e-audit preparation and keeps the home tiles 1–7 unique', () => {
    const tiles = allServices().filter((s) => s.homeOrder).map((s) => s.homeOrder).sort();
    expect(tiles).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(allServices().find((s) => s.homeOrder === 7)!.slug).toBe('pidhotovka-do-e-audytu');
  });
  it('ends the reorganisation post with «…ліквідаційні акти.» and drops the NGO financial monitoring', () => {
    const last = (c: typeof uk) => c.articles[REORGANISATION_POST.slug].content.at(-1) as any;
    expect(last(uk).children[0].text).toMatch(/готує розподільчі баланси й ліквідаційні акти\.$/);
    expect(last(en).children[0].text).toMatch(/prepare separation balance sheets and liquidation documents\.$/);
    expect(structure.audiences.find((a) => a.order === NGO_AUDIENCE.order)!.services).not.toContain(NGO_AUDIENCE.dropped);
  });
});

describe('diiaCityTitle', () => {
  it('replaces only the shipped title', async () => {
    const f = fakeStrapi((locale) => ({ documentId: 'd', title: locale === 'uk' ? DIIA_CITY_SHIPPED_TITLE.uk : 'An editor’s title' }));
    expect(await diiaCityTitle(f.strapi)).toEqual(['uk: perevirka-zvitu-diia-city title']);
    expect(f.updates).toEqual([{ documentId: 'd', locale: 'uk', data: { title: uk.services['perevirka-zvitu-diia-city'].title }, status: 'published' }]);
  });
  it('does nothing without the service', async () => {
    expect(await diiaCityTitle(fakeStrapi(() => null).strapi)).toEqual(['nothing to change']);
  });
});

describe('financialSectorLine', () => {
  it('swaps the shipped item for the seed’s, keeps the other items and an editor’s list', async () => {
    const f = fakeStrapi((locale) =>
      locale === 'uk'
        ? { documentId: 's', deliverables: [{ id: 1, text: 'Перший.' }, { id: 2, text: FINANCIAL_SECTOR.shipped.uk }] }
        : { documentId: 's', deliverables: [{ id: 3, text: 'An editor rewrote this.' }] },
    );
    expect(await financialSectorLine(f.strapi)).toEqual(['uk: list item replaced']);
    expect(f.updates[0].data.deliverables).toEqual([
      { text: 'Перший.' },
      { text: uk.services[FINANCIAL_SECTOR.slug].deliverables![2] },
    ]);
  });
  it('finds the new item in both seed languages', () => {
    for (const [locale, c] of [['uk', uk], ['en', en]] as const) {
      expect(c.services[FINANCIAL_SECTOR.slug].deliverables!.filter((t) => t.startsWith(FINANCIAL_SECTOR.freshLead[locale]))).toHaveLength(1);
    }
  });
});

describe('removePresaleAudit', () => {
  const docs = (presale: boolean, ddTitle: Record<string, string>) => (locale: string | undefined, filters: any): Doc => {
    if (filters.slug === PRESALE.slug) return presale ? { documentId: 'pre' } : null;
    return { documentId: 'dd', title: ddTitle[locale!] };
  };

  it('deletes it in every language, hands its home tile on and renames due diligence', async () => {
    const f = fakeStrapi(docs(true, PRESALE.dueDiligence.shipped));
    expect(await removePresaleAudit(f.strapi)).toEqual([
      'removed peredprodazhnyi-audyt',
      'home tile 7: pidhotovka-do-e-audytu',
      'uk: due-diligence title',
      'en: due-diligence title',
    ]);
    expect(f.deleted).toEqual([{ documentId: 'pre', locale: '*' }]);
    expect(f.dbWrites).toEqual([{ where: { slug: 'pidhotovka-do-e-audytu', homeOrder: 0 }, data: { homeOrder: 7, homeFeatured: true } }]);
    expect(f.updates.map((u) => [u.locale, u.data.title])).toEqual([
      ['uk', 'Фінансовий та податковий Due Diligence (Передпродажний аудит)'],
      ['en', 'Financial and tax due diligence (pre-sale audit)'],
    ]);
  });
  it('skips what is already done: no service, tile 7 taken, an editor’s title', async () => {
    const f = fakeStrapi(docs(false, { uk: 'Due Diligence', en: 'Due diligence' }), 1);
    expect(await removePresaleAudit(f.strapi)).toEqual(['nothing to change']);
    expect(f.deleted).toEqual([]);
    expect(f.dbWrites).toEqual([]);
    expect(f.updates).toEqual([]);
  });
});

describe('reorganisationPostCut', () => {
  it('replaces the shipped last paragraph with the cut one and drops what follows', async () => {
    const before = [paragraph('Вступ.'), paragraph(REORGANISATION_POST.shippedLast.uk), paragraph('Хвіст.')];
    const f = fakeStrapi((locale) => (locale === 'uk' ? { documentId: 'a', content: before } : { documentId: 'a', content: [paragraph('Own text.')] }));
    expect(await reorganisationPostCut(f.strapi)).toEqual(['uk: post cut (1 blocks after it dropped)']);
    expect(f.updates).toEqual([
      { documentId: 'a', locale: 'uk', data: { content: [paragraph('Вступ.'), uk.articles[REORGANISATION_POST.slug].content.at(-1)] }, status: 'published' },
    ]);
  });
  it('matches the paragraph the seed shipped before the cut', () => {
    for (const [locale, c] of [['uk', uk], ['en', en]] as const) {
      const cut = (c.articles[REORGANISATION_POST.slug].content.at(-1) as any).children[0].text as string;
      expect(REORGANISATION_POST.shippedLast[locale].startsWith(cut.slice(0, -1))).toBe(true);
    }
  });
});

describe('ngoNoMonitoring', () => {
  it('unlinks financial monitoring from the NGO audience, in each language that still has it', async () => {
    const services = [{ documentId: 'npo', slug: 'audyt-neprybutkovykh-orhanizatsii' }, { documentId: 'fm', slug: NGO_AUDIENCE.dropped }];
    const seen: any[] = [];
    const f = fakeStrapi((locale, filters) => {
      seen.push([locale, filters.label]);
      return { documentId: 'aud', services: locale === 'uk' ? services : services.slice(0, 1) };
    });
    expect(await ngoNoMonitoring(f.strapi)).toEqual(['uk: finansovyi-monitorynh unlinked']);
    expect(seen).toEqual([['uk', 'NGO та донори'], ['en', 'NGOs & donors']]);
    expect(f.updates[0].data).toEqual({ services: { disconnect: [{ documentId: 'fm', locale: 'uk' }] } });
  });
});
