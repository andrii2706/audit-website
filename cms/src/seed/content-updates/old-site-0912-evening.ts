/**
 * Client edits of 09.12.2026 (evening) to the services carried over from the old site: the Дія Сіті advantages list,
 * «Розробка бізнес-планів» cut down to the business-plan help, and service 13 renamed with its new sentence on whom we
 * audit. The new texts come from the seed (old-site/{uk,en}.ts); each change is written only where the database still
 * holds the shipped text, so an editor's own wording stays.
 */
import * as legacy from '../legacy';
import { md } from '../md';
import { seoFor } from '../seo';
import { LOCALES, SVC, save, type Strapi } from './shared';

type Locale = (typeof LOCALES)[number];
type BlockNode = { type: string; text?: string; children?: BlockNode[] };

/** All the text of a block (or a text node), without markup. */
const blockText = (node: BlockNode): string => node.text ?? (node.children ?? []).map(blockText).join('');
const plainText = (blocks: BlockNode[]) => blocks.map(blockText).join('\n');
const itemTexts = (block: BlockNode | undefined) => (block?.type === 'list' ? (block.children ?? []).map(blockText) : []);
const sameItems = (block: BlockNode | undefined, items: readonly string[]) =>
  JSON.stringify(itemTexts(block)) === JSON.stringify(items);

/** A copy of `blocks` with `count` blocks from `at` replaced by `block` (the CMS targets ES2020: no toSpliced). */
const replaceAt = (blocks: BlockNode[], at: number, count: number, block: BlockNode) => [...blocks.slice(0, at), block, ...blocks.slice(at + count)];

const findService = (strapi: Strapi, slug: string, locale: Locale) =>
  strapi.documents(SVC).findFirst({ filters: { slug }, locale, populate: ['seo'] } as any) as Promise<any>;

/** The «Ваші переваги:» list of the Дія Сіті report check as shipped. */
export const SHIPPED_DIIA_CITY = {
  slug: 'perevirka-zvitu-diia-city',
  heading: { uk: 'Ваші переваги:', en: 'Your advantages:' },
  shipped: {
    uk: [
      'На Вас працює команда сертифікованих (реєстрових) аудиторів національної компанії з 13-річним досвідом та бездоганною репутацією, яка наділена правом проведення перевірок резидентів Дія Сіті у відповідності до даного Закону;',
      "Ви виконаєте обов'язкові вимоги щодо звітування для підтвердження права застосовувати пільговий режим оподаткування,",
      'Зниження ризику прийняття неправильних рішень на основі неперевіреної або недостовірної інформації;',
      'Виявлення прихованих резервів компанії та законне зниження податкового навантаження.',
    ],
    en: [
      'A team of certified (registered) auditors of a national company with 13 years of experience and an impeccable reputation works for you, which is authorized to conduct inspections of Diya City residents in accordance with this Law;',
      'You will fulfill the mandatory reporting requirements to confirm the right to apply the preferential tax regime;',
      'Reducing the risk of making wrong decisions based on unverified or unreliable information;',
      "Identification of the company's hidden reserves and legal reduction of the tax burden.",
    ],
  },
} as const;

/** The seed's list right after the given heading. */
function seedListAfter(blocks: BlockNode[], heading: string): BlockNode {
  const at = blocks.findIndex((b) => b.type === 'heading' && blockText(b) === heading);
  const list = blocks[at + 1];
  if (at < 0 || list?.type !== 'list') throw new Error(`no list after «${heading}» in the seed`);
  return list;
}

/**
 * Client, 09.12.2026: «заберіть останнє речення (виявлення прихованих резервів...)» and «в першому виправте : на вас
 * працює команда сертифікованих аудиторів компанії з 15 річним досвідом, яка має право проводити такі перевірки
 * відповідно до Закону». Swaps the shipped advantages list for the seed's.
 */
export async function diiaCityAdvantages(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  for (const locale of LOCALES) {
    const d = await findService(strapi, SHIPPED_DIIA_CITY.slug, locale);
    const description = (d?.description ?? []) as BlockNode[];
    const at = description.findIndex((b) => sameItems(b, SHIPPED_DIIA_CITY.shipped[locale]));
    if (!d || at < 0) continue;
    const seed = legacy.LEGACY[locale].serviceExtras[SHIPPED_DIIA_CITY.slug] as BlockNode[];
    const fresh = seedListAfter(seed, SHIPPED_DIIA_CITY.heading[locale]);
    await save(strapi, SVC, d.documentId, locale, { description: replaceAt(description, at, 1, fresh) });
    notes.push(`${locale}: advantages list`);
  }
  return notes.length ? notes : ['nothing to change'];
}

/** «Розробка бізнес-планів» as shipped from the old site (excerpt and the Markdown of its description). */
export const SHIPPED_BUSINESS_PLANS = {
  slug: 'rozrobka-biznes-planiv',
  excerpt: {
    uk: 'Супутні аудиторські послуги: тестування компетенцій фінансової служби, оцінка підприємницьких та податкових ризиків, розробка бізнес-плану та плану фінансування інвестицій.',
    en: 'If you are interested in some idea connected with business, you can always order a business plan for it.',
  },
  body: {
    uk: `
### Супутні аудиторські послуги

Крім безпосередньо аудиту, наша команда пропонує для підприємств Львова та області супутні аудиторські послуги. Ми надаємо професійні незалежні висновки щодо питань, внесених Замовником.

Звертайтеся, якщо вас цікавить:

- тестування компетенцій фінансової служби,
- оцінка підприємницьких та податкових ризиків підприємства,
- розробка бізнес-плану, плану фінансування інвестицій.

**Тестування персоналу** набирає все більшої популярності серед підприємців. Цей інструмент дозволяє виявити недопрацювання в системі підбору кваліфікованих кадрів, мотивації персоналу, провівши аналіз стратегічних та тактичних цілей, мотивів та очікувань працівників.

Згідно запиту керівництва, тестування може охопити як весь персонал, так і окремих працівників.

Ми надаємо висновки та свої рекомендації щодо:

- відповідності професійних знань займаній посаді;
- пропозиції щодо ротацій персоналу;
- відповідності персоналу цілям підприємства;
- ініціації стимулів для персоналу в умовах нових цілей підприємства;
- обсягів необхідних ресурсів для зміни існуючої системи мотивації.

**Оцінка підприємницьких ризиків:** якщо у вас виникли труднощі чи питання щодо правильності процесу оцінювання ризиків, здійснюваного управлінським персоналом, ви завжди можете звернутися в компанію «Бізнес Партнери». У нас працюють лише висококваліфіковані спеціалісти, які проконсультують та допоможуть розробити програму заходів, спрямовану на зменшення ризиків.

**Розробка бізнес-плану** – ваша найкраща інвестиція в майбутній проект. Вдала його розробка може не лише заощадити певні кошти, але й надійно представити проект перед інвесторами.

Завдяки бізнес-плану ви отримуєте орієнтири для подальших кроків та вагомий чинник для одержання фінансової підтримки від потенційних інвесторів (іноземних зокрема).

Наша команда має успішний досвід розробки бізнес-планів з метою залучення фінансування, незалежно від сфери, в якій планується старт проекту. Існують критерії, яких ми дотримуємось безумовно:

- чітко визначаємо з Замовником мету: як правило, вона окреслюється проблемами, які даний бізнес-план покликаний вирішити;
- визначаємось з цільовою аудиторією: для кого призначений бізнес-план (внутрішнє використання, інвестори тощо);
- збираємо всю можливу інформацію, необхідну для написання бізнес-плану;
- обираємо структуру та приступаємо до написання.
`,
    en: `
### Business plans designing

If you are interested in some idea connected with business, you can always order a business plan for it.

After the designing of a business plan, assessment of its efficiency and taking decision to launch a new project a lot of new organizational issues may arise, for example, registration of a new enterprise, licensing etc. Also a need to keep accounting and tax keeping, choosing optimal tax system may arise.

We are ready to help you and to give you our support in critical situations!
`,
  },
} as const;

/**
 * Client, 09.12.2026: «залиште лише інформацію: допомога з розробкою бізнес плану, його аналіз, розрахунок прогнозу
 * доходів та витрат інвестпроекту. Все решта заберіть.» Writes the seed's excerpt and description over the shipped ones.
 */
export async function businessPlanText(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  for (const locale of LOCALES) {
    const d = await findService(strapi, SHIPPED_BUSINESS_PLANS.slug, locale);
    if (!d) continue;
    const fresh = legacy.LEGACY[locale].newServices[SHIPPED_BUSINESS_PLANS.slug];
    const data: Record<string, unknown> = {};
    if (d.excerpt === SHIPPED_BUSINESS_PLANS.excerpt[locale]) data.excerpt = fresh.excerpt;
    const shippedBody = plainText(md(SHIPPED_BUSINESS_PLANS.body[locale]) as BlockNode[]);
    if (plainText((d.description ?? []) as BlockNode[]) === shippedBody) data.description = fresh.body;
    if (!Object.keys(data).length) continue;
    await save(strapi, SVC, d.documentId, locale, data);
    notes.push(`${locale}: ${Object.keys(data).join(', ')}`);
  }
  return notes.length ? notes : ['nothing to change'];
}

/** Service 13 as shipped: both earlier titles, the English search titles, the excerpt and the «whom we audit» part. */
export const SHIPPED_CAPITAL_MARKETS = {
  slug: 'audyt-dlia-nktspfr',
  titles: {
    uk: ['Обов’язковий аудит для НКЦПФР', 'Аудит для ринку капіталів та фінансові послуги'],
    en: ['Statutory Audit for the National Securities and Stock Market Commission', 'Audit for Capital Markets and Financial Services'],
  },
  seoTitles: { uk: [], en: ['Statutory audit for the NSSMC', 'Audit for capital markets and financial services'] },
  excerpt: {
    uk: 'Аудит професійних учасників ринку цінних паперів та емітентів цінних паперів (ПАТ ПрАТ) з дотриманням усіх вимог НКЦПФР.',
    en: 'Audit of professional issuers and market professionals that meets all the requirements set by the National Securities and Stock Market Commission.',
  },
  /** The paragraph that introduces the list of whom we audit, and that list. */
  whom: {
    uk: {
      lead: 'Ми здійснюємо аудит професійних учасників ринку цінних паперів та емітентів цінних паперів (ПАТ ПрАТ), в тому числі:',
      items: ['компаній з управління активами', 'інститутів спільного інвестування (ІСІ та КІФ)', 'торговців цінними паперами', 'депозитарних установ та зберігачів.'],
    },
    en: {
      lead: 'We conduct audit of professional issuers and market professionals, i.e.:',
      items: ['Asset management companies;', 'Joint investment institutions (JII, CIF);', 'Traders in securities;', 'Depositary establishments and holders;', 'Issuers of securities.'],
    },
  },
} as const;

/** The description with the shipped «whom we audit» paragraph and list replaced by `sentence`, or null if absent. */
function replaceWhom(description: BlockNode[], locale: Locale, sentence: BlockNode): BlockNode[] | null {
  const { lead, items } = SHIPPED_CAPITAL_MARKETS.whom[locale];
  const at = description.findIndex((b, i) => b.type === 'paragraph' && blockText(b) === lead && sameItems(description[i + 1], items));
  return at < 0 ? null : replaceAt(description, at, 2, sentence);
}

/** The seed paragraph of service 13 that says whom we audit (the same sentence as its excerpt). */
function seedWhomParagraph(locale: Locale): BlockNode {
  const fresh = legacy.LEGACY[locale].newServices[SHIPPED_CAPITAL_MARKETS.slug];
  const paragraph = (fresh.body as BlockNode[]).find((b) => b.type === 'paragraph' && blockText(b) === fresh.excerpt);
  if (!paragraph) throw new Error(`no «whom we audit» paragraph in the ${locale} seed of ${SHIPPED_CAPITAL_MARKETS.slug}`);
  return paragraph;
}

/** What to write onto service 13 in one language; empty when the editors changed everything already. */
function capitalMarketsChanges(d: any, locale: Locale): Record<string, unknown> {
  const fresh = legacy.LEGACY[locale].newServices[SHIPPED_CAPITAL_MARKETS.slug];
  const data: Record<string, unknown> = {};
  if ((SHIPPED_CAPITAL_MARKETS.titles[locale] as readonly string[]).includes(d.title)) data.title = fresh.title;
  if (d.excerpt === SHIPPED_CAPITAL_MARKETS.excerpt[locale]) data.excerpt = fresh.excerpt;
  const description = replaceWhom((d.description ?? []) as BlockNode[], locale, seedWhomParagraph(locale));
  if (description) data.description = description;
  const seo = seoFor(locale, SHIPPED_CAPITAL_MARKETS.slug);
  if (seo && (SHIPPED_CAPITAL_MARKETS.seoTitles[locale] as readonly string[]).includes(d.seo?.metaTitle)) {
    const { id: _id, ...rest } = d.seo as Record<string, unknown>;
    data.seo = { ...rest, ...seo };
  }
  return data;
}

/**
 * Client, 09.12.2026 (evening): service 13 is «Аудит для ринку капіталів та ринку фінансових послуг»; its text: «Проведемо
 * аудит професійних учасників ринку капіталу, КУА, інвестиційних компаній, КІФ, ІСІ, лізингових та фінансових компаній.»
 * That sentence becomes the excerpt and replaces the old site's paragraph and list on whom we audit.
 */
export async function capitalMarketsService(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  for (const locale of LOCALES) {
    const d = await findService(strapi, SHIPPED_CAPITAL_MARKETS.slug, locale);
    if (!d) continue;
    const data = capitalMarketsChanges(d, locale);
    if (!Object.keys(data).length) continue;
    await save(strapi, SVC, d.documentId, locale, data);
    notes.push(`${locale}: ${Object.keys(data).join(', ')}`);
  }
  return notes.length ? notes : ['nothing to change'];
}
