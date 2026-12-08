import * as legacy from '../legacy';
import { LOCALES, REPORT, save, uploadSeedAsset, type Strapi } from './shared';

/**
 * Client, 07.12.2026: the transparency reports (2019–2025, incl. the corrected 2019, 2020 and 2024 ones) and the
 * 2022 financial statements as PDFs, shipped in cms/seed-assets/reports (`legacy.reports[].file`). Each goes onto its
 * report entry (found by year, correction flag and type) unless that entry already has a file — an editor's upload
 * always stays. Unpublished entries are left alone; deleted ones aren't re-created.
 */
export async function reportFiles(strapi: Strapi): Promise<string[]> {
  let attached = 0;
  let kept = 0;
  const skipped: string[] = [];
  for (const r of legacy.reports) {
    if (!r.file) continue;
    const doc = await strapi.documents(REPORT).findFirst({
      locale: 'uk',
      status: 'published',
      filters: { year: r.year, isCorrection: r.isCorrection, docType: r.docType },
      populate: { file: true },
    } as any);
    if (!doc) {
      skipped.push(r.key);
      continue;
    }
    if (doc.file) {
      kept++;
      continue;
    }
    const file = await uploadSeedAsset(strapi, `reports/${r.file}`, 'application/pdf', legacy.LEGACY.uk.reports[r.key]);
    for (const locale of LOCALES) {
      const loc = await strapi.documents(REPORT).findOne({ documentId: doc.documentId, locale, status: 'published' } as any);
      if (loc) await save(strapi, REPORT, doc.documentId, locale, { file: file.id });
    }
    attached++;
  }
  return [`report files attached: ${attached}`, ...(kept ? [`kept editors' files: ${kept}`] : []), ...(skipped.length ? [`no published entry: ${skipped.join(', ')}`] : [])];
}
