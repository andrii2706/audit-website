import { LOCALES, HOME, save, uploadSeedAsset, type Strapi } from './shared';

/**
 * The hero video shipped with the code (cms/seed-assets, see its README for the source and licence). Client 07.12.2026:
 * a mining site instead of the contract signing — MINING_VIDEO, swapped in by `2026-12-07-hero-mining` (registered
 * once `hero-mining.mp4` is in seed-assets; it replaces only the shipped signing video).
 */
export const HERO_VIDEO = { file: 'hero-signing.mp4', alt: { uk: 'Підписання договору', en: 'Signing an agreement' } };
export const MINING_VIDEO = { file: 'hero-mining.mp4', alt: { uk: 'Кар\u2019єр з висоти', en: 'An open-pit mine from above' } };
const PREVIOUS_HERO_VIDEOS = ['hero-signing.mp4'];

/**
 * Puts the shipped hero video into the media library and onto the home page, unless an editor already chose one.
 * The file isn't in the database or in cms/public/uploads (neither is deployed), so every database, local or on the
 * server, gets it this way.
 */
export async function heroVideo(strapi: Strapi): Promise<string[]> {
  const home = await strapi.documents(HOME).findFirst({ locale: 'uk', populate: { heroVideo: true } } as any);
  if (!home) return ['no home page yet'];
  if (home.heroVideo) return ['home page already has a video, kept'];
  const file = await uploadSeedAsset(strapi, HERO_VIDEO.file, 'video/mp4', HERO_VIDEO.alt.uk);
  for (const locale of LOCALES) {
    const doc = await strapi.documents(HOME).findFirst({ locale } as any);
    if (doc) await save(strapi, HOME, doc.documentId, locale, { heroVideo: file.id });
  }
  return [`home page video: ${HERO_VIDEO.file}`];
}

/** Client 07.12.2026: the mining video replaces the shipped signing video (an editor's own choice stays). */
export async function heroMining(strapi: Strapi): Promise<string[]> {
  const home = await strapi.documents(HOME).findFirst({ locale: 'uk', populate: { heroVideo: true } } as any);
  if (!home) return ['no home page yet'];
  const current = home.heroVideo as { name?: string } | null;
  if (current && !PREVIOUS_HERO_VIDEOS.includes(current.name ?? '')) return [`home page video «${current.name}» kept`];
  const file = await uploadSeedAsset(strapi, MINING_VIDEO.file, 'video/mp4', MINING_VIDEO.alt.uk);
  for (const locale of LOCALES) {
    const doc = await strapi.documents(HOME).findFirst({ locale } as any);
    if (doc) await save(strapi, HOME, doc.documentId, locale, { heroVideo: file.id });
  }
  return [`home page video: ${MINING_VIDEO.file}`];
}
