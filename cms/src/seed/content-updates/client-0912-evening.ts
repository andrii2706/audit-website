/**
 * The client's edits of 09.12.2026 (evening) for databases seeded earlier. Each function replaces only the value this
 * project shipped, so whatever an editor already changed in Strapi stays.
 */
import * as structure from '../structure';
import { allServices } from '../services-order';
import { CONTENT, LOCALES, SVC, ARTICLE, save, type Strapi } from './shared';

const AUDIENCE = 'api::audience.audience' as any;

type Locale = (typeof LOCALES)[number];
type BlockNode = { type: string; text?: string; children?: BlockNode[] };
type Bullet = { id?: number; text: string };

const plainText = (node: BlockNode): string => node.text ?? (node.children ?? []).map(plainText).join('');
const orNothing = (notes: string[]) => (notes.length ? notes : ['nothing to change']);

/** Writes the seed's title onto a service whose title is still the one shipped before. */
async function retitleService(strapi: Strapi, slug: string, shipped: Record<Locale, string>): Promise<string[]> {
  const notes: string[] = [];
  for (const locale of LOCALES) {
    const doc = await strapi.documents(SVC).findFirst({ filters: { slug }, locale } as any);
    if (!doc || doc.title !== shipped[locale]) continue;
    await save(strapi, SVC, doc.documentId, locale, { title: CONTENT[locale].services[slug].title });
    notes.push(`${locale}: ${slug} title`);
  }
  return notes;
}

export const DIIA_CITY_SHIPPED_TITLE: Record<Locale, string> = {
  uk: 'Перевірка річного та початкового звіту резидента Дія Сіті',
  en: 'Review of initial and annual Diia City resident reports',
};

/** Client: «Перевірка початкового та річного Звіту про відповідність Резидента Дія Сіті» («поміняйте послідовність слів»). */
export async function diiaCityTitle(strapi: Strapi): Promise<string[]> {
  return orNothing(await retitleService(strapi, 'perevirka-zvitu-diia-city', DIIA_CITY_SHIPPED_TITLE));
}

/** The «Обов’язковий аудит» list item as shipped and the lead-in of its replacement in the seed. */
export const FINANCIAL_SECTOR = {
  slug: 'obovyazkovyy-audyt',
  shipped: {
    uk: 'Аудит для фінансового сектору та емітентів: незалежна перевірка емітентів цінних паперів, професійних учасників фондового ринку та фінансових компаній (крім банків).',
    en: 'Audits for the financial sector and issuers: securities issuers, professional stock-market participants and financial companies (except banks)',
  },
  freshLead: {
    uk: 'Аудит для емітентів, професійних учасників ринку капіталів та фінансових компаній:',
    en: 'Audits for issuers, professional capital-market participants and financial companies:',
  },
} as const;

/**
 * Client: «поправте будь ласка на для емітентів, професійних учасників ринку капіталів та фінансових компаній». Swaps
 * the shipped item of the «Професійно проводимо:» list (a card on the service page) for the seed's new one.
 */
export async function financialSectorLine(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  for (const locale of LOCALES) {
    const doc = await strapi.documents(SVC).findFirst({ filters: { slug: FINANCIAL_SECTOR.slug }, locale, populate: ['deliverables'] } as any);
    const items = (doc?.deliverables ?? []) as Bullet[];
    const shipped = FINANCIAL_SECTOR.shipped[locale];
    if (!doc || !items.some((b) => b.text === shipped)) continue;
    const fresh = CONTENT[locale].services[FINANCIAL_SECTOR.slug].deliverables!.find((t) => t.startsWith(FINANCIAL_SECTOR.freshLead[locale]))!;
    const deliverables = items.map(({ id: _id, ...b }) => (b.text === shipped ? { ...b, text: fresh } : b));
    await save(strapi, SVC, doc.documentId, locale, { deliverables });
    notes.push(`${locale}: list item replaced`);
  }
  return orNothing(notes);
}

/** «Передпродажний аудит» duplicated «Фінансовий та податковий Due Diligence» (client, 09.12.2026). */
export const PRESALE = {
  slug: 'peredprodazhnyi-audyt',
  homeOrder: 7,
  dueDiligence: { slug: 'due-diligence', shipped: { uk: 'Фінансовий та податковий Due Diligence', en: 'Financial and tax due diligence' } },
} as const;

/** Deletes the pre-sale audit in every language; returns whether there was one. */
async function deletePresaleAudit(strapi: Strapi): Promise<boolean> {
  const doc = await strapi.documents(SVC).findFirst({ filters: { slug: PRESALE.slug } } as any);
  if (!doc) return false;
  await strapi.documents(SVC).delete({ documentId: doc.documentId, locale: '*' } as any);
  return true;
}

/** Gives the freed home tile to the service the seed puts there, if no service holds it and that one is not on the home page. */
async function fillFreedHomeTile(strapi: Strapi): Promise<string | null> {
  const query = strapi.db.query(SVC);
  if ((await query.count({ where: { homeOrder: PRESALE.homeOrder } })) > 0) return null;
  const heir = allServices().find((s) => s.homeOrder === PRESALE.homeOrder)!;
  const res = await query.updateMany({ where: { slug: heir.slug, homeOrder: 0 }, data: { homeOrder: PRESALE.homeOrder, homeFeatured: true } });
  return res?.count ? heir.slug : null;
}

/**
 * Client: «Передпродажний аудит» goes, «Фінансовий та податковий Due Diligence» gets «(Передпродажний аудит)». Its home
 * tile goes to the next audit service the seed puts there. The old address redirects to due diligence (web
 * legacy-redirects.ts).
 */
export async function removePresaleAudit(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  if (await deletePresaleAudit(strapi)) notes.push(`removed ${PRESALE.slug}`);
  const tile = await fillFreedHomeTile(strapi);
  if (tile) notes.push(`home tile ${PRESALE.homeOrder}: ${tile}`);
  notes.push(...(await retitleService(strapi, PRESALE.dueDiligence.slug, PRESALE.dueDiligence.shipped)));
  return orNothing(notes);
}

/** The post's last paragraph as shipped; the client cut it after «…ліквідаційні акти» (the seed holds the cut one). */
export const REORGANISATION_POST = {
  slug: 'reorhanizatsiia-biznesu',
  shippedLast: {
    uk: 'Команда «Бізнес Партнери» супроводжує реорганізацію комплексно: консультує з обліку та оподаткування, готує розподільчі баланси й ліквідаційні акти, проводить ініціативний аудит для їх підтвердження, а юристи фірми беруть на себе корпоративні процедури та реєстрацію змін. Залиште заявку — ми оцінимо вашу ситуацію та запропонуємо план дій.',
    en: 'The Business Partners team supports reorganisations end to end: we advise on accounting and taxes, prepare separation balance sheets and liquidation documents, perform a voluntary audit to confirm them, and our lawyers handle corporate procedures and registration of changes. Send us a request and we will assess your situation and propose a plan.',
  },
} as const;

/**
 * Client: «Викиньте все після слів ...готуємо ліквідаційні чи розподільчі баланси». Where the post still has the shipped
 * paragraph, it is replaced by the seed's shortened one and everything after it is dropped.
 */
export async function reorganisationPostCut(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  for (const locale of LOCALES) {
    const doc = await strapi.documents(ARTICLE).findFirst({ filters: { slug: REORGANISATION_POST.slug }, locale } as any);
    const blocks = (doc?.content ?? []) as BlockNode[];
    const at = blocks.findIndex((b) => plainText(b) === REORGANISATION_POST.shippedLast[locale]);
    if (!doc || at < 0) continue;
    const seed = CONTENT[locale].articles[REORGANISATION_POST.slug].content;
    const cut = seed[seed.length - 1];
    await save(strapi, ARTICLE, doc.documentId, locale, { content: [...blocks.slice(0, at), cut] });
    notes.push(`${locale}: post cut (${blocks.length - at - 1} blocks after it dropped)`);
  }
  return orNothing(notes);
}

/** The NGO audience («NGO та донори») and the service the client took out of it. */
export const NGO_AUDIENCE = { order: 3, dropped: 'finansovyi-monitorynh' } as const;

/** Client: «Для громадських організацій — заберіть звідти фінансовий моніторинг». Unlinks it in every language. */
export async function ngoNoMonitoring(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  const index = structure.audiences.findIndex((a) => a.order === NGO_AUDIENCE.order);
  for (const locale of LOCALES) {
    const label = CONTENT[locale].audiences[index].label;
    const doc = await strapi.documents(AUDIENCE).findFirst({ filters: { label }, locale, populate: ['services'] } as any);
    const dropped = ((doc?.services ?? []) as { documentId: string; slug: string }[]).find((s) => s.slug === NGO_AUDIENCE.dropped);
    if (!doc || !dropped) continue;
    await save(strapi, AUDIENCE, doc.documentId, locale, { services: { disconnect: [{ documentId: dropped.documentId, locale }] } });
    notes.push(`${locale}: ${NGO_AUDIENCE.dropped} unlinked`);
  }
  return orNothing(notes);
}
