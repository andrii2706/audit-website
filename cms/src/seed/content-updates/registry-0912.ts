/**
 * Client edits of 09.12.2026 to the About page: the register section is titled by the firm's register number, the
 * requisites («Політика відкритості компанії») no longer list the old insurance policy or the 2023/2024 quality orders.
 * The new texts are the seed's (content/{uk,en}.ts, old-site/{uk,en}.ts); each change is written only where the
 * database still holds the shipped text, so an editor's own wording stays.
 */
import { ABOUT, CONTENT, LOCALES, save, type Strapi } from './shared';

type Locale = (typeof LOCALES)[number];
type BlockNode = { type: string; text?: string; children?: BlockNode[] };
/** A text of both languages as shipped (`old`) and as the client wants it now (`fresh`). */
type TextChange = { old: Record<Locale, string>; fresh: Record<Locale, string> };

/** The register section heading as shipped; the new one is the seed's `about.registryTitle`. */
export const SHIPPED_REGISTRY_TITLE: Record<Locale, string> = {
  uk: 'Реєстр ОСНАД і контроль якості',
  en: 'Audit register and quality control',
};

/** Client: «Викиньте детальну інформацію про страхування проф.відповідальності, бо там вказані старі поліси». */
export const INSURANCE_ITEM: TextChange = {
  old: {
    uk: 'Професійна відповідальність (цивільно-правова відповідальність) застрахована в АТ Страхова компанія «Брокбізнес», договір 002- 704567/025 ДВ від 10.11.2023р., термін дії договору: з 12.12.2023 до 11.12.2024р., загальна страхова сума 10 000 000 грн.',
    en: 'Professional liability (civil-legal liability) is insured at JSC Insurance Company "Brokbusiness", Contract #002704440/025, dated November 03, 2022, term of the contract: from December, 12, 2022 to December 11, 2023, total insurance amount UAH 10,000,000.',
  },
  fresh: {
    uk: 'Фірма застрахувала професійну відповідальність перед третіми особами.',
    en: 'The firm has insured its professional liability to third parties.',
  },
};

/** Client: «змініть детальну інформацію про перевірку контролю якості на наказ 36 кя від 22.06.2026 року». */
export const QUALITY_ORDER_ITEM: TextChange = {
  old: {
    uk: "Успішно пройшла планову перевірку з контролю якості аудиторських послуг Інспекції з якості Органу суспільного нагляду за аудиторською діяльністю, наказ 1-кя від 03.02.2023 та перевірку про відстеження виконання обов'язкових рекомендацій, наказ 25-кя від 15.04.2024 року;",
    en: 'Successfully passed a scheduled inspection to control the quality of audit services of the Quality Inspectorate of the Public Supervision Authority for Auditing, Order #1-kja of February 03, 2023 and an inspection to monitor the implementation of mandatory recommendations, Order #25 of April 25, 2024;',
  },
  fresh: {
    uk: 'Успішно пройшла перевірку з контролю якості аудиторських послуг, наказ 36-кя від 22.06.2026 року;',
    en: 'Successfully passed the quality control review of audit services, Order No. 36-кя of 22.06.2026;',
  },
};

const findAbout = (strapi: Strapi, locale: Locale) => strapi.documents(ABOUT).findFirst({ locale } as any) as Promise<any>;

const itemText = (item: BlockNode) => (item.children ?? []).map((c) => c.text ?? '').join('');
const hasListItem = (blocks: BlockNode[], text: string) =>
  blocks.some((b) => b.type === 'list' && b.children?.some((item) => itemText(item) === text));

/** Copies the blocks with every list item that reads `from` turned into a single plain-text item `to`. */
export function replaceListItem(blocks: BlockNode[], from: string, to: string): BlockNode[] {
  return blocks.map((b) => {
    if (b.type !== 'list' || !b.children) return b;
    return { ...b, children: b.children.map((item) => (itemText(item) === from ? { ...item, children: [{ type: 'text', text: to }] } : item)) };
  });
}

/** Client: «Розділ Реєстр ОСНАД і контроль якості. Змініть на номер в реєстрі аудиторів та САД 4463.» */
export async function registryHeading(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  for (const locale of LOCALES) {
    const about = await findAbout(strapi, locale);
    if (about?.registryTitle !== SHIPPED_REGISTRY_TITLE[locale]) continue;
    await save(strapi, ABOUT, about.documentId, locale, { registryTitle: CONTENT[locale].about.registryTitle });
    notes.push(`${locale}: registry heading`);
  }
  return notes.length ? notes : ['nothing to change'];
}

/** Swaps one shipped list item of the About requisites for its new text, in every language that still has it. */
async function replaceRequisitesItem(strapi: Strapi, change: TextChange, label: string): Promise<string[]> {
  const notes: string[] = [];
  for (const locale of LOCALES) {
    const about = await findAbout(strapi, locale);
    const requisites = (about?.requisites ?? []) as BlockNode[];
    if (!hasListItem(requisites, change.old[locale])) continue;
    await save(strapi, ABOUT, about.documentId, locale, { requisites: replaceListItem(requisites, change.old[locale], change.fresh[locale]) });
    notes.push(`${locale}: ${label}`);
  }
  return notes.length ? notes : ['nothing to change'];
}

export const insuranceShort = (strapi: Strapi) => replaceRequisitesItem(strapi, INSURANCE_ITEM, 'insurance item shortened');

export const qualityOrder2026 = (strapi: Strapi) => replaceRequisitesItem(strapi, QUALITY_ORDER_ITEM, 'quality order 36-кя');
