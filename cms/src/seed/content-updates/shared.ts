/** What the content updates share: the content-type uids, the texts of both languages and the write helpers. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Core } from '@strapi/strapi';
import uk from '../content/uk';
import en from '../content/en';

export const CONTENT = { uk, en } as const;
export const LOCALES = ['uk', 'en'] as const;
export const SVC = 'api::service.service' as any;
export const TEAM = 'api::team-member.team-member' as any;
export const HOME = 'api::homepage.homepage' as any;
export const CAT = 'api::service-category.service-category' as any;
export const ABOUT = 'api::about-page.about-page' as any;
export const CAREER = 'api::career-page.career-page' as any;
export const GLOBAL = 'api::global.global' as any;
export const ARTICLE = 'api::article.article' as any;
export const REPORT = 'api::transparency-report.transparency-report' as any;

export type Strapi = Core.Strapi;
export type ContentUpdate = { id: string; run: (strapi: Strapi) => Promise<string[]> };

/** Writes a localization; publishes it too when the type has drafts (otherwise the change would stay a draft). */
export async function save(strapi: Strapi, uid: any, documentId: string, locale: string, data: Record<string, unknown>) {
  const drafts = !!(strapi.contentType(uid) as any)?.options?.draftAndPublish;
  await strapi.documents(uid).update({ documentId, locale, data, ...(drafts ? { status: 'published' } : {}) } as any);
}

/**
 * Puts a file from cms/seed-assets into the media library and returns it. The upload service may move the file it
 * gets, so it gets a copy. A missing file throws: the update fails loudly and is retried on the next start.
 */
export async function uploadSeedAsset(strapi: Strapi, rel: string, mimetype: string, alt: string): Promise<any> {
  const src = path.join(strapi.dirs.app.root, 'seed-assets', rel);
  if (!fs.existsSync(src)) throw new Error(`${src} not found`);
  const name = path.basename(rel);
  const tmp = path.join(os.tmpdir(), `bp-${Date.now()}-${name}`);
  fs.copyFileSync(src, tmp);
  try {
    const [file]: any[] = await strapi.plugin('upload').service('upload').upload({
      data: { fileInfo: { name, alternativeText: alt } },
      files: { filepath: tmp, originalFilename: name, mimetype, size: fs.statSync(tmp).size } as any,
    });
    return file;
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
