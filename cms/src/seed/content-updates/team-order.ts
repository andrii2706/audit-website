import * as structure from '../structure';
import { CONTENT, LOCALES, TEAM, save, type Strapi } from './shared';

/**
 * Client, 08.12.2026: «пані Наталя Цуприк має бути завжди перша в списку, потім Коваль Андрій Іванович і далі за
 * алфавітом». Writes `structure.teamOrder` into the seeded members (found by their Ukrainian name); the site sorts
 * equal numbers by surname. Members an editor renamed or added are left alone and listed.
 */
export async function teamOrder(strapi: Strapi): Promise<string[]> {
  const notFound: string[] = [];
  let set = 0;
  for (const [k, member] of CONTENT.uk.team.entries()) {
    const doc = await strapi.documents(TEAM).findFirst({ locale: 'uk', filters: { name: member.name } } as any);
    if (!doc) {
      notFound.push(member.name);
      continue;
    }
    // «Порядок» isn't localized, but write every language so no localization keeps an old value.
    for (const locale of LOCALES) await save(strapi, TEAM, doc.documentId, locale, { order: structure.teamOrder[k] });
    set++;
  }
  return [`team order set: ${set}`, ...(notFound.length ? [`not found: ${notFound.join(', ')}`] : [])];
}
