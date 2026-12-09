import { describe, expect, it } from 'vitest';
import { LEGACY } from '../src/seed/legacy';
import { md } from '../src/seed/md';
import en from '../src/seed/content/en';
import { assuranceSid, SHIPPED_LAST_ITEM } from '../src/seed/content-updates/sid-0912';

const SLUG = 'nadannia-vpevnenosti';
const SID_ITEM = 'перевірка виконання інвесторами вимог Спеціального інвестиційного договору (СІД).';
const SIA_SENTENCE = 'Our assurance engagements include checking that investors meet the requirements of a Special Investment Agreement (SIA).';

/** The service as shipped before 09.12.2026: the uk old-site list, no description in English. */
const SHIPPED_UK = md(`
### Інші надання впевненості

- підтвердження достовірності річних звітних даних страховиків чи інших фінансових установ;
- підтвердження звіту для резидента Дія Сіті;
- ${SHIPPED_LAST_ITEM}
`);

/** One service document per locale that keeps the descriptions written to it; records every update. */
function fakeDocs(descriptions: Record<string, unknown[]>) {
  const updates: { locale: string; data: any }[] = [];
  const strapi = {
    contentType: () => ({ options: { draftAndPublish: true } }),
    documents: () => ({
      findFirst: async ({ locale }: any) => ({ documentId: 's', description: descriptions[locale] }),
      update: async ({ locale, data }: any) => {
        updates.push({ locale, data });
        descriptions[locale] = data.description;
      },
    }),
  };
  return { strapi: strapi as any, updates };
}

const itemTexts = (blocks: any[]) =>
  blocks.find((b) => b.type === 'list').children.map((item: any) => item.children.map((c: any) => c.text).join(''));

describe('seed: СІД on «Надання впевненості» (client, 09.12.2026)', () => {
  it('ends the uk «Інші надання впевненості» list with the СІД item', () => {
    const items = itemTexts(LEGACY.uk.serviceExtras[SLUG]);
    expect(items.slice(-2)).toEqual(['підтвердження звіту про корпоративне управління чи звіту про управління;', SID_ITEM]);
  });

  it('gives the en description the SIA sentence', () => {
    expect(en.services[SLUG].body).toEqual(md(SIA_SENTENCE));
  });
});

describe('2026-12-09-assurance-sid', () => {
  it('adds the seed’s item to the shipped uk list and the sentence to the empty en description', async () => {
    const { strapi, updates } = fakeDocs({ uk: structuredClone(SHIPPED_UK), en: [] });
    const notes = await assuranceSid(strapi);
    expect(notes).toEqual(['uk: СІД item added to «Інші надання впевненості»', 'en: SIA sentence added to the description']);
    const uk = updates.find((u) => u.locale === 'uk')!.data.description;
    expect(uk[0]).toEqual(SHIPPED_UK[0]);
    expect(itemTexts(uk)).toEqual(itemTexts(LEGACY.uk.serviceExtras[SLUG]));
    expect(updates.find((u) => u.locale === 'en')!.data.description).toEqual(en.services[SLUG].body);
  });

  it('changes nothing on a second run', async () => {
    const { strapi, updates } = fakeDocs({ uk: structuredClone(SHIPPED_UK), en: [] });
    await assuranceSid(strapi);
    const notes = await assuranceSid(strapi);
    expect(updates).toHaveLength(2);
    expect(notes).toEqual(['nothing to change']);
  });

  it('leaves descriptions an editor changed alone', async () => {
    const edited = md('- підтвердження звіту про управління.');
    const { strapi, updates } = fakeDocs({ uk: edited, en: md('An editor wrote this.') });
    expect(await assuranceSid(strapi)).toEqual(['nothing to change']);
    expect(updates).toEqual([]);
  });

  it('does not add a second mention when an editor already wrote about СІД', async () => {
    const { strapi, updates } = fakeDocs({ uk: [...structuredClone(SHIPPED_UK), ...md('Перевіряємо СІД.')], en: [] });
    await assuranceSid(strapi);
    expect(updates.map((u) => u.locale)).toEqual(['en']);
  });
});
