import { LOCALES, HOME, save, uploadSeedAsset, type Strapi } from './shared';

/**
 * The hero photo shipped with the code (cms/seed-assets, see its README): the client's own picture of 09.12.2026
 * («ця фотка має бути замість відео на заставці»). The site shows it in the hero window instead of the video.
 */
export const HERO_IMAGE = { file: 'hero-handshake.jpg', alt: { uk: 'Рукостискання ділових партнерів', en: 'Business partners shaking hands' } };

/**
 * Puts the shipped hero photo into the media library and onto the home page, unless an editor already chose one.
 * `heroImage` is not localized; it is saved on every localization, as `heroVideo` is (hero-video.ts).
 */
export async function heroImage(strapi: Strapi): Promise<string[]> {
  const home = await strapi.documents(HOME).findFirst({ locale: 'uk', populate: { heroImage: true } } as any);
  if (!home) return ['no home page yet'];
  if (home.heroImage) return ['home page already has a hero photo, kept'];
  const file = await uploadSeedAsset(strapi, HERO_IMAGE.file, 'image/jpeg', HERO_IMAGE.alt.uk);
  for (const locale of LOCALES) {
    const doc = await strapi.documents(HOME).findFirst({ locale } as any);
    if (doc) await save(strapi, HOME, doc.documentId, locale, { heroImage: file.id });
  }
  return [`home page hero photo: ${HERO_IMAGE.file}`];
}
