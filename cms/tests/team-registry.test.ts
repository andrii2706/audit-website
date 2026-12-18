import { describe, expect, it } from 'vitest';
import uk from '../src/seed/content/uk';
import { teamRegistry } from '../src/seed/legacy';
import { SHIPPED_REGISTRY_SUFFIX, teamRegistryNumbers, withoutRegistrySuffix } from '../src/seed/content-updates/team-registry';

const NUMBERS: Record<string, string> = {
  'Устінова Олена Євгенівна': '102907',
  'Мирончук Надія Романівна': '102914',
  'Цуприк Наталія Андріївна': '102031',
  'Стельмах Володимир Романович': '102032',
  'Шевчук Любов Михайлівна': '102128',
  'Шиганов Володимир Олексійович': '101761',
};

/** Team members as `docs[locale][name]` (en found by documentId = name); records every update. */
function fakeTeam(docs: Record<string, Record<string, any>>) {
  const updates: { documentId: string; locale: string; data: any }[] = [];
  const strapi = {
    contentType: () => ({ options: { draftAndPublish: false } }),
    documents: () => ({
      findFirst: async ({ locale, filters }: any) => (docs[locale]?.[filters.name] ? { documentId: filters.name, ...docs[locale][filters.name] } : null),
      findOne: async ({ locale, documentId }: any) => (docs[locale]?.[documentId] ? { documentId, ...docs[locale][documentId] } : null),
      update: async ({ documentId, locale, data }: any) => { updates.push({ documentId, locale, data }); },
    }),
  };
  return { strapi: strapi as any, updates };
}

describe('seed: auditor register numbers (client 18.12.2026)', () => {
  it('gives each auditor the client’s number and the lawyer none', () => {
    const byName = Object.fromEntries(uk.team.map((m, k) => [m.name, teamRegistry[k]]));
    expect(byName).toEqual({ ...NUMBERS, 'Коваль Андрій Іванович': null });
  });

  it('no longer has an experience line or a register number inside the credential', () => {
    for (const m of uk.team) {
      expect(m).not.toHaveProperty('experience');
      expect(m.credential).not.toMatch(/\d{6}/);
    }
  });
});

describe('content update: register numbers', () => {
  it('takes off only the shipped suffix of that number', () => {
    const suffix = SHIPPED_REGISTRY_SUFFIX.uk('102031');
    expect(withoutRegistrySuffix(`Сертифікований аудитор · САР${suffix}`, suffix)).toBe('Сертифікований аудитор · САР');
    expect(withoutRegistrySuffix('Сертифікований аудитор · 102031', suffix)).toBe('Сертифікований аудитор · 102031');
    expect(withoutRegistrySuffix(null, suffix)).toBeNull();
  });

  it('writes the number and cleans the credential in both languages, keeping an editor’s own values', () => {
    const { strapi, updates } = fakeTeam({
      uk: {
        'Цуприк Наталія Андріївна': { credential: 'Сертифікований аудитор · САР · ACCA DipIFR · Реєстр аудиторів № 102031' },
        'Устінова Олена Євгенівна': { credential: 'Сертифікований аудитор · ACCA DipIFR' },
        'Шевчук Любов Михайлівна': { credential: 'Своє', auditorRegistryNumber: '999' },
        'Коваль Андрій Іванович': { credential: 'Адвокат' },
      },
      en: {
        'Цуприк Наталія Андріївна': { credential: 'Certified auditor · Auditor register No 102031' },
      },
    });
    return teamRegistryNumbers(strapi).then((notes) => {
      expect(updates).toEqual([
        { documentId: 'Цуприк Наталія Андріївна', locale: 'uk', data: { auditorRegistryNumber: '102031', credential: 'Сертифікований аудитор · САР · ACCA DipIFR' } },
        { documentId: 'Цуприк Наталія Андріївна', locale: 'en', data: { auditorRegistryNumber: '102031', credential: 'Certified auditor' } },
        { documentId: 'Устінова Олена Євгенівна', locale: 'uk', data: { auditorRegistryNumber: '102907' } },
      ]);
      expect(notes[0]).toBe('registry numbers: Цуприк, Шевчук, Устінова');
      expect(notes[1]).toMatch(/not found: .*Стельмах/);
    });
  });
});
