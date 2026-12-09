import fs from 'node:fs';
import path from 'node:path';
import * as legacy from '../legacy';
import { LOCALES, save, uploadSeedAsset, type Strapi } from './shared';

/** Client logos shipped in cms/seed-assets/clients/<file name of legacy.clients[].sourceUrl> (from the old site, white margins trimmed). */
export const CLIENT_LOGOS_DIR = 'clients';
const CLIENT = 'api::client-logo.client-logo' as any;

/**
 * Client 07.12.2026: «логотипи компаній, які співпрацюють». The «Нам довіряють» entries were seeded with names only
 * (the images were on the old site, `npm run import-media`). Puts each shipped logo onto its entry (found by name)
 * unless it already has one; logos that aren't shipped are listed and left alone.
 */
export async function clientLogos(strapi: Strapi): Promise<string[]> {
  const dir = path.join(strapi.dirs.app.root, 'seed-assets', CLIENT_LOGOS_DIR);
  let attached = 0;
  let kept = 0;
  const missing: string[] = [];
  let added = 0;
  for (const [k, c] of legacy.clients.entries()) {
    const f = path.basename(c.sourceUrl);
    if (!fs.existsSync(path.join(dir, f))) {
      missing.push(f);
      continue;
    }
    let doc = await strapi.documents(CLIENT).findFirst({ locale: 'uk', filters: { name: c.name }, populate: { logo: true } } as any);
    if (doc?.logo) {
      kept++;
      continue;
    }
    const mimetype = /\.png$/i.test(f) ? 'image/png' : /\.gif$/i.test(f) ? 'image/gif' : 'image/jpeg';
    const file = await uploadSeedAsset(strapi, `${CLIENT_LOGOS_DIR}/${f}`, mimetype, c.name);
    if (!doc) {
      // A client the seed didn't have yet (WIG, added 07.12.2026): created in both languages, at the end of the strip.
      doc = await strapi.documents(CLIENT).create({ locale: 'uk', data: { name: c.name, sourceUrl: c.sourceUrl, order: k + 1, logo: file.id } } as any);
      for (const locale of LOCALES.filter((l) => l !== 'uk')) {
        await save(strapi, CLIENT, doc!.documentId, locale, { name: c.name, sourceUrl: c.sourceUrl, order: k + 1, logo: file.id });
      }
      added++;
      continue;
    }
    for (const locale of LOCALES) {
      const loc = await strapi.documents(CLIENT).findOne({ documentId: doc.documentId, locale } as any);
      if (loc) await save(strapi, CLIENT, doc.documentId, locale, { logo: file.id });
    }
    attached++;
  }
  return [
    `client logos attached: ${attached}`,
    ...(added ? [`clients added: ${added}`] : []),
    ...(kept ? [`kept editors' logos: ${kept}`] : []),
    ...(missing.length ? [`not shipped: ${missing.join(', ')}`] : []),
  ];
}

/** Clients taken off the «Нам довіряють» strip (client, 09.12.2026: «забрати Рік авто, Дністер, ФК Екскомбуд»). */
export const REMOVED_CLIENTS = ['Дністер', 'Екскомбуд', 'Rik Auto'];

/** Deletes the removed clients in every language. */
export async function removeClients(strapi: Strapi): Promise<string[]> {
  const removed: string[] = [];
  for (const name of REMOVED_CLIENTS) {
    const doc = await strapi.documents(CLIENT).findFirst({ locale: 'uk', filters: { name } } as any);
    if (!doc) continue;
    await strapi.documents(CLIENT).delete({ documentId: doc.documentId, locale: '*' } as any);
    removed.push(name);
  }
  return [removed.length ? `clients removed: ${removed.join(', ')}` : 'nothing to remove'];
}
