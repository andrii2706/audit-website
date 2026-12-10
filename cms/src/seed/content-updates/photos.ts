/** Photos shipped in cms/seed-assets: service covers and the industry slider. */
import fs from 'node:fs';
import path from 'node:path';
import { LOCALES, SVC, HOME, TEAM, save, uploadSeedAsset, type Strapi } from './shared';

/** Service photos shipped in cms/seed-assets/services/<slug>.jpg (client 07.12.2026; free Pexels photos since the evening, see servicePhotosStock). */
export const SERVICE_PHOTOS_DIR = 'services';

/**
 * Client 07.12.2026: every audit service has a photo; 08.12.2026: the consulting and legal services too («немає
 * фоток»). Puts `seed-assets/services/<slug>.jpg` onto the service's `cover` unless it already has one, so a run
 * after new files were added only fills the services still without a photo.
 */
export async function servicePhotos(strapi: Strapi): Promise<string[]> {
  const dir = path.join(strapi.dirs.app.root, 'seed-assets', SERVICE_PHOTOS_DIR);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.jpe?g$/i.test(f)) : [];
  let attached = 0;
  let kept = 0;
  const missing: string[] = [];
  for (const f of files) {
    const slug = f.replace(/\.jpe?g$/i, '');
    const doc = await strapi.documents(SVC).findFirst({ locale: 'uk', filters: { slug }, populate: { cover: true } } as any);
    if (!doc) {
      missing.push(slug);
      continue;
    }
    if (doc.cover) {
      kept++;
      continue;
    }
    const file = await uploadSeedAsset(strapi, `${SERVICE_PHOTOS_DIR}/${f}`, 'image/jpeg', doc.title);
    for (const locale of LOCALES) {
      const loc = await strapi.documents(SVC).findOne({ documentId: doc.documentId, locale } as any);
      if (loc) await save(strapi, SVC, doc.documentId, locale, { cover: file.id });
    }
    attached++;
  }
  return [`service photos attached: ${attached}`, ...(kept ? [`kept editors' photos: ${kept}`] : []), ...(missing.length ? [`no such service: ${missing.join(', ')}`] : [])];
}

/**
 * Client 07.12.2026 (evening): the services get photos that fit them (free Pexels photos, large) instead of ONUR's
 * industry pictures, which now stay only in «Галузі». The new files replaced the old ones in seed-assets/services under
 * the same names, so a cover still holding the previously shipped file (same name, other size) is swapped; an empty
 * cover gets the photo; a cover an editor chose (another name) stays.
 */
export async function servicePhotosStock(strapi: Strapi): Promise<string[]> {
  const dir = path.join(strapi.dirs.app.root, 'seed-assets', SERVICE_PHOTOS_DIR);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.jpe?g$/i.test(f)) : [];
  let replaced = 0;
  let kept = 0;
  for (const f of files) {
    const slug = f.replace(/\.jpe?g$/i, '');
    const doc = await strapi.documents(SVC).findFirst({ locale: 'uk', filters: { slug }, populate: { cover: true } } as any);
    if (!doc) continue;
    const cover = doc.cover as { name?: string; size?: number } | null;
    const kb = fs.statSync(path.join(dir, f)).size / 1000;
    if (cover && (cover.name !== f || Math.abs((cover.size ?? 0) - kb) < 1)) {
      kept++;
      continue;
    }
    const file = await uploadSeedAsset(strapi, `${SERVICE_PHOTOS_DIR}/${f}`, 'image/jpeg', doc.title);
    for (const locale of LOCALES) {
      const loc = await strapi.documents(SVC).findOne({ documentId: doc.documentId, locale } as any);
      if (loc) await save(strapi, SVC, doc.documentId, locale, { cover: file.id });
    }
    replaced++;
  }
  return [`service photos set: ${replaced}`, ...(kept ? [`kept: ${kept}`] : [])];
}

/**
 * Client 07.12.2026: «фотки для галузей … як степер». Photos (ONUR Group, with permission) for the home «Галузі»
 * slider, by the brief's industry text (uk); null = none shipped (an editor uploads one). Files in seed-assets/industries.
 */
export const INDUSTRY_PHOTOS: Record<string, string | null> = {
  'Харчова промисловість': 'agro.jpg',
  'Легка та важка промисловість': 'production.jpg',
  'Будівництво доріг': 'roads.jpg',
  'Житлове, комерційне будівництво та нерухомість': 'construction.jpg',
  'Сфера ІТ': null,
  'Видобування': 'mining.jpg',
  'Відновлювальна енергетика': 'energy.jpg',
  // Pexels 10827916 and 11798250 (free licence), chosen on 10.12.2026.
  'Охорона здоров\u2019я': 'health.jpg',
  'Діяльність професійних учасників ринку цінних паперів': 'securities.jpg',
};
export const INDUSTRY_PHOTOS_DIR = 'industries';

/**
 * Puts the shipped industry photos onto the home page's «Галузі» rows (field «Зображення» of each row). The uk row is
 * found by its text; the en list is parallel (same position). A row that already has a picture keeps it; texts are kept
 * as they are.
 */
export async function industryPhotos(strapi: Strapi): Promise<string[]> {
  const uk = await strapi.documents(HOME).findFirst({ locale: 'uk', populate: { industries: { populate: { image: true } } } } as any);
  if (!uk?.industries?.length) return ['no industries on the home page'];
  const uploaded = new Map<string, number>();
  const photoAt = async (i: number): Promise<number | null> => {
    const f = INDUSTRY_PHOTOS[uk.industries[i]?.text?.trim()];
    if (!f) return null;
    if (!uploaded.has(f)) {
      const file = await uploadSeedAsset(strapi, `${INDUSTRY_PHOTOS_DIR}/${f}`, 'image/jpeg', uk.industries[i].text);
      uploaded.set(f, file.id);
    }
    return uploaded.get(f)!;
  };
  let set = 0;
  for (const locale of LOCALES) {
    const doc = locale === 'uk' ? uk : await strapi.documents(HOME).findFirst({ locale, populate: { industries: { populate: { image: true } } } } as any);
    if (!doc?.industries?.length) continue;
    const rows: { text: string; image: number | null }[] = [];
    let changed = false;
    for (const [i, row] of (doc.industries as any[]).entries()) {
      const own = row.image?.id ?? null;
      const shipped = own ? null : await photoAt(i);
      if (shipped) changed = true;
      rows.push({ text: row.text, image: own ?? shipped });
    }
    if (!changed) continue;
    await save(strapi, HOME, doc.documentId, locale, { industries: rows });
    set++;
  }
  return [`industry photos: ${uploaded.size} files, ${set} languages updated`];
}

/**
 * Team portraits shipped in cms/seed-assets/team, by the member's Ukrainian name (client 09.12.2026: «не бачу фото
 * нашої команди» — photos uploaded only into one local database never reached the others). Add a line per photo.
 */
/**
 * Portraits by the member's uk name: Tsupryk's sent by the client, the others as uploaded into the local Strapi
 * (09.12.2026, «на енві досі одна фотка» — a photo uploaded into one database never reaches another).
 */
export const TEAM_PHOTOS: Record<string, string> = {
  'Цуприк Наталія Андріївна': 'tsupryk.jpg',
  'Коваль Андрій Іванович': 'koval.jpg',
  'Мирончук Надія Романівна': 'myronchuk.jpg',
  'Стельмах Володимир Романович': 'stelmakh.jpg',
  'Устінова Олена Євгенівна': 'ustinova.jpg',
  'Шевчук Любов Михайлівна': 'shevchuk.jpg',
  'Шиганов Володимир Олексійович': 'shyhanov.jpg',
  'Анастасія Продан': 'prodan.jpg',
  'Маркіян Бурак': 'burak.jpg',
};

/** Members added in the local Strapi on 09.12.2026 (Ukrainian only, as entered there), created where missing. */
export const NEW_TEAM_MEMBERS = [
  { name: 'Анастасія Продан', role: 'сертифікований аудитор' },
  { name: 'Маркіян Бурак', role: 'Сертифікований оцінювач рухомого і нерухомого майна, молодший аудитор' },
];

/** Creates the new members a database lacks, in Ukrainian, without an order (so they come last, as added). */
export async function newTeamMembers(strapi: Strapi): Promise<string[]> {
  const added: string[] = [];
  for (const m of NEW_TEAM_MEMBERS) {
    if (await strapi.documents(TEAM).findFirst({ locale: 'uk', filters: { name: m.name } } as any)) continue;
    await strapi.documents(TEAM).create({ locale: 'uk', data: { ...m } } as any);
    added.push(m.name);
  }
  return [added.length ? `members added: ${added.join(', ')}` : 'members already there'];
}
export const TEAM_PHOTOS_DIR = 'team';

/** Puts the shipped portraits onto members without a photo, in both languages (one upload per file). */
export async function teamPhotos(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  for (const [name, file] of Object.entries(TEAM_PHOTOS)) {
    const uk = await strapi.documents(TEAM).findFirst({ locale: 'uk', filters: { name }, populate: ['photo'] } as any);
    if (!uk) { notes.push(`not found: ${name}`); continue; }
    if (uk.photo) { notes.push(`kept own photo: ${name}`); continue; }
    const upload = await uploadSeedAsset(strapi, `${TEAM_PHOTOS_DIR}/${file}`, 'image/jpeg', name);
    for (const locale of LOCALES) {
      // Only the languages the member has: an update in a missing one would create it without the required texts.
      const loc = await strapi.documents(TEAM).findOne({ documentId: uk.documentId, locale } as any);
      if (loc) await save(strapi, TEAM, uk.documentId, locale, { photo: upload.id });
    }
    notes.push(`photo: ${name}`);
  }
  return notes;
}

/**
 * Client 09.12.2026: pictures they chose (Pinterest) for three services, shipped under the services' own file names.
 * A cover still holding the earlier shipped photo (same file name, other dimensions) or none gets the new one; a cover
 * an editor chose (another name) stays. Dimensions, not sizes, tell the files apart: Strapi may re-compress uploads.
 */
/** Width and height of a JPEG, from its start-of-frame marker (no image library needed). */
export function jpegSize(jpeg: Buffer): { width: number; height: number } {
  let at = 2; // after the SOI marker
  while (at + 9 < jpeg.length) {
    const marker = jpeg[at + 1];
    const isStartOfFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isStartOfFrame) return { height: jpeg.readUInt16BE(at + 5), width: jpeg.readUInt16BE(at + 7) };
    at += 2 + jpeg.readUInt16BE(at + 2);
  }
  throw new Error('not a JPEG with a frame header');
}

export const CLIENT_SERVICE_PHOTOS = ['obovyazkovyy-audyt', 'podatkovyi-konsaltynh', 'kompleksnyi-analiz-diialnosti'];

export async function clientServicePhotos(strapi: Strapi): Promise<string[]> {
  const set: string[] = [];
  for (const slug of CLIENT_SERVICE_PHOTOS) {
    const f = `${slug}.jpg`;
    const doc = await strapi.documents(SVC).findFirst({ locale: 'uk', filters: { slug }, populate: { cover: true } } as any);
    if (!doc) continue;
    const { width, height } = jpegSize(fs.readFileSync(path.join(strapi.dirs.app.root, 'seed-assets', SERVICE_PHOTOS_DIR, f)));
    const cover = doc.cover as { name?: string; width?: number; height?: number } | null;
    if (cover && (cover.name !== f || (cover.width === width && cover.height === height))) continue;
    const file = await uploadSeedAsset(strapi, `${SERVICE_PHOTOS_DIR}/${f}`, 'image/jpeg', doc.title);
    for (const locale of LOCALES) {
      const loc = await strapi.documents(SVC).findOne({ documentId: doc.documentId, locale } as any);
      if (loc) await save(strapi, SVC, doc.documentId, locale, { cover: file.id });
    }
    set.push(slug);
  }
  return [set.length ? `client photos set: ${set.join(', ')}` : 'covers already set'];
}
