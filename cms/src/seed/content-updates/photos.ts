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
  'Охорона здоров\u2019я': null,
  'Діяльність професійних учасників ринку цінних паперів': null,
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
export const TEAM_PHOTOS: Record<string, string> = {
  'Цуприк Наталія Андріївна': 'tsupryk.jpg',
};
export const TEAM_PHOTOS_DIR = 'team';

/** Puts the shipped portraits onto members without a photo, in both languages (one upload per file). */
export async function teamPhotos(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  for (const [name, file] of Object.entries(TEAM_PHOTOS)) {
    const uk = await strapi.documents(TEAM).findFirst({ locale: 'uk', filters: { name }, populate: ['photo'] } as any);
    if (!uk) { notes.push(`not found: ${name}`); continue; }
    if (uk.photo) { notes.push(`kept own photo: ${name}`); continue; }
    const upload = await uploadSeedAsset(strapi, `${TEAM_PHOTOS_DIR}/${file}`, 'image/jpeg', name);
    for (const locale of LOCALES) await save(strapi, TEAM, uk.documentId, locale, { photo: upload.id });
    notes.push(`photo: ${name}`);
  }
  return notes;
}
