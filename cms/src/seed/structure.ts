/**
 * Language-independent structure of the starter content for «Бізнес Партнери» (bp-audit.com.ua):
 * slugs, order, relations and contacts. Texts live in ./content/<locale>.ts (same keys).
 * Source: the client's technical specification (Oct 2026). Nothing here is invented. Requisites missing from the brief
 * (EDRPOU, register number) come from the client's old site — see ./legacy.ts.
 */

export type Block = { type: string; [k: string]: unknown };
const txt = (text: string, bold = false) => ({ type: 'text', text, ...(bold ? { bold: true } : {}) });
export const p = (text: string): Block => ({ type: 'paragraph', children: [txt(text)] });
/** Paragraph that starts with a bold lead-in: pb('Lead:', ' rest') */
export const pb = (lead: string, rest: string): Block => ({ type: 'paragraph', children: [txt(lead, true), txt(rest)] });
export const h2 = (text: string): Block => ({ type: 'heading', level: 2, children: [txt(text)] });
export const h3 = (text: string): Block => ({ type: 'heading', level: 3, children: [txt(text)] });
export const ul = (items: string[]): Block => ({
  type: 'list',
  format: 'unordered',
  children: items.map((text) => ({ type: 'list-item', children: [txt(text)] })),
});

export const categories = [
  { key: 'audit', slug: 'audyt', order: 1 },
  { key: 'consulting', slug: 'konsaltynh', order: 2 },
  { key: 'legal', slug: 'yurydychni-posluhy', order: 3 },
] as const;

export type CategoryKey = (typeof categories)[number]['key'];

/** Services in display order. homeOrder 1 = the big tile, 2–5 small tiles, 6–7 wide tiles — audit only (client, 27.11.2026). */
export const services: { slug: string; cat: CategoryKey; homeOrder?: number; steps?: boolean }[] = [
  { slug: 'obovyazkovyy-audyt', cat: 'audit', homeOrder: 1, steps: true },
  // Client 09.12.2026: «послуги для резидентів Дія Сіті перенести другими після аудиту».
  { slug: 'perevirka-zvitu-diia-city', cat: 'audit', homeOrder: 2, steps: true },
  { slug: 'initsiatyvnyy-audyt', cat: 'audit', homeOrder: 3, steps: true },
  { slug: 'ohliad-promizhnoi-zvitnosti', cat: 'audit', steps: true },
  { slug: 'nadannia-vpevnenosti', cat: 'audit', homeOrder: 5, steps: true },
  { slug: 'audyt-neprybutkovykh-orhanizatsii', cat: 'audit', steps: true },
  { slug: 'due-diligence', cat: 'audit', homeOrder: 4, steps: true },
  { slug: 'perevirka-zvitu-defence-city', cat: 'audit', steps: true },
  { slug: 'taksonomiia-xbrl', cat: 'audit' },
  { slug: 'uzghodzheni-protsedury', cat: 'audit', homeOrder: 6, steps: true },
  // One of the agreed procedures in the brief (p. 3–4) the client wants as a service of its own (27.11.2026). Its twin
  // «Передпродажний аудит» was folded into due-diligence on 09.12.2026 (client); this one took its home tile.
  { slug: 'pidhotovka-do-e-audytu', cat: 'audit', homeOrder: 7, steps: true },
  { slug: 'podatkove-planuvannia', cat: 'consulting' },
  { slug: 'podatkovyi-konsaltynh', cat: 'consulting' },
  { slug: 'metodolohiia-obliku-msfz', cat: 'consulting' },
  { slug: 'reorhanizatsiia-likvidatsiia', cat: 'consulting' },
  { slug: 'finansova-ekspertyza', cat: 'consulting' },
  { slug: 'legal-due-diligence', cat: 'legal' },
  { slug: 'korporatyvne-pravo', cat: 'legal' },
  { slug: 'sudove-predstavnytstvo', cat: 'legal' },
  { slug: 'dohovirne-pravo-zed', cat: 'legal' },
  { slug: 'suprovid-hrantiv-mtd', cat: 'legal' },
  { slug: 'litsenzuvannia-akredytatsiia', cat: 'legal' },
  { slug: 'finansovyi-monitorynh', cat: 'legal' },
  { slug: 'ekspertni-konsultatsii', cat: 'legal' },
];

/** "Who we help" tabs → related services (same order as content.audiences). */
export const audiences = [
  { order: 1, services: ['obovyazkovyy-audyt', 'ohliad-promizhnoi-zvitnosti', 'taksonomiia-xbrl', 'metodolohiia-obliku-msfz'] },
  { order: 2, services: ['initsiatyvnyy-audyt', 'due-diligence', 'podatkove-planuvannia', 'korporatyvne-pravo'] },
  // Client 09.12.2026: no financial monitoring for NGOs («заберіть звідти фінансовий моніторинг»).
  { order: 3, services: ['audyt-neprybutkovykh-orhanizatsii', 'uzghodzheni-protsedury', 'suprovid-hrantiv-mtd'] },
  { order: 4, services: ['perevirka-zvitu-diia-city', 'perevirka-zvitu-defence-city', 'nadannia-vpevnenosti', 'finansova-ekspertyza'] },
];

/** Team members (texts in content.team, same order). Photos: to be provided by the client. */
export const teamCount = 7;

/**
 * «Порядок» of the team members, by position in content.team (client 08.12.2026): Tsupryk first, Koval second, the
 * rest share TEAM_ORDER_REST and the site lists them alphabetically by surname (web `lib/team-order.ts`). Members
 * editors add get no «Порядок» (the field has no default) and come last, the newest at the bottom.
 */
export const TEAM_ORDER_REST = 3;
export const teamOrder = [1, TEAM_ORDER_REST, 2, TEAM_ORDER_REST, TEAM_ORDER_REST, TEAM_ORDER_REST, TEAM_ORDER_REST];

export const articles = [
  { slug: 'reorhanizatsiia-biznesu', readingMinutes: 5 },
  { slug: 'do-uvahy-rezydentiv-diia-city', readingMinutes: 5 },
  { slug: 'shcho-take-defence-city', readingMinutes: 4 },
];

export const quickServices = ['obovyazkovyy-audyt', 'initsiatyvnyy-audyt', 'perevirka-zvitu-diia-city', 'perevirka-zvitu-defence-city', 'due-diligence', 'uzghodzheni-protsedury'];
export const deadlineService = 'perevirka-zvitu-diia-city';

/** Contacts and requisites (not translated). Empty strings = not provided yet. */
export const contacts = {
  phone: '+380673705846',
  phoneSecondary: '+380503173661',
  email: 'businesspartners@ukr.net',
  // From the old site (bp-audit.com.ua → «Про компанію»).
  edrpou: '37741155',
  registryNumber: '4463',
  // Office «вулиця Лемківська, 9а» — the exact Google Maps point sent by the client (02.11.2026). The brief's longitude
  // (24.02329) pointed to the other side of the road. The embed uses these exact coordinates.
  mapQuery: '49.8531048,24.0258748',
  // Optional text the embedded map searches for instead of the coordinates (empty = use mapQuery).
  mapPlace: '',
  // The place card as Google itself links it (the same place as place_id ChIJBQeoDAndOkcRrtekOqNKLRY). The Maps apps on
  // iPhone and Android open this form; a `place_id:` / `query_place_id` link makes them search for the id text (04.12).
  // The site takes the route destination from the place name in this link.
  mapUrl:
    'https://www.google.com/maps/place/%D0%B2%D1%83%D0%BB%D0%B8%D1%86%D1%8F+%D0%9B%D0%B5%D0%BC%D0%BA%D1%96%D0%B2%D1%81%D1%8C%D0%BA%D0%B0,+9%D0%B0,+%D0%9B%D1%8C%D0%B2%D1%96%D0%B2,+%D0%9B%D1%8C%D0%B2%D1%96%D0%B2%D1%81%D1%8C%D0%BA%D0%B0+%D0%BE%D0%B1%D0%BB%D0%B0%D1%81%D1%82%D1%8C,+79000/@49.8531048,24.0258748,17z/data=!4m6!3m5!1s0x473add090ca801f5:0x5f79fa6afa5ef109!8m2!3d49.8531048!4d24.0258748!16s%2Fg%2F11zf3_psyt',
  telegramUrl: '',
  // Content protection on the site (Strapi → Глобальні налаштування → «Захист контенту»); everything on by default.
  protection: { enabled: true, blockCopy: true, blockContextMenu: true, blockImageSaving: true, blockPrint: true, blockShortcuts: true, blockAiCrawlers: true, allowContactCopy: true },
  viberUrl: '',
  whatsappUrl: '',
};
