import { teamRegistry } from '../legacy';
import { CONTENT, LOCALES, TEAM, save, type Strapi } from './shared';

/**
 * Client, 18.12.2026: «замість поля роки досвіду заміни на поле реєстровий номер». The schema dropped `experience`
 * and gained `auditorRegistryNumber`; this writes the numbers (`legacy.teamRegistry`) into the seeded members, found by
 * their Ukrainian name, where the field is still empty. The seed used to append the number to «Кваліфікація»; that
 * suffix, exactly as shipped, is taken off so the number isn't shown twice. A credential an editor rewrote is kept.
 */
export const SHIPPED_REGISTRY_SUFFIX: Record<(typeof LOCALES)[number], (n: string) => string> = {
  uk: (n) => ` · Реєстр аудиторів № ${n}`,
  en: (n) => ` · Auditor register No ${n}`,
};

/** The credential without the shipped register suffix for `n`; anything else unchanged. */
export function withoutRegistrySuffix(credential: string | null | undefined, suffix: string): string | null | undefined {
  return credential?.endsWith(suffix) ? credential.slice(0, -suffix.length) : credential;
}

export async function teamRegistryNumbers(strapi: Strapi): Promise<string[]> {
  const set: string[] = [];
  const notFound: string[] = [];
  for (const [k, member] of CONTENT.uk.team.entries()) {
    const number = teamRegistry[k];
    if (!number) continue;
    const uk = await strapi.documents(TEAM).findFirst({ locale: 'uk', filters: { name: member.name } } as any);
    if (!uk) {
      notFound.push(member.name);
      continue;
    }
    for (const locale of LOCALES) {
      const doc = locale === 'uk' ? uk : await strapi.documents(TEAM).findOne({ documentId: uk.documentId, locale } as any);
      if (!doc) continue;
      const data: Record<string, unknown> = {};
      if (!doc.auditorRegistryNumber) data.auditorRegistryNumber = number;
      const credential = withoutRegistrySuffix(doc.credential, SHIPPED_REGISTRY_SUFFIX[locale](number));
      if (credential !== doc.credential) data.credential = credential;
      if (Object.keys(data).length) await save(strapi, TEAM, uk.documentId, locale, data);
    }
    set.push(member.name.split(' ')[0]);
  }
  return [`registry numbers: ${set.join(', ') || 'none'}`, ...(notFound.length ? [`not found: ${notFound.join(', ')}`] : [])];
}
