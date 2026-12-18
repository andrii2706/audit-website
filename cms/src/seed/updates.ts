import type { Core } from '@strapi/strapi';
import type { ContentUpdate } from './content-updates/shared';
import { aboutNoTransferPricing, auditFocus, briefComplete, briefVerbatim, capitalMarketsTitle, diiaCitySecond, hrRecordsAudit, industriesWithWhom, noBiographies, removeArticles2018, statsCooperation, statsWording } from './content-updates/texts';
import { heroMining, heroVideo } from './content-updates/hero-video';
import { heroImage } from './content-updates/hero-image';
import { assuranceSid } from './content-updates/sid-0912';
import { insuranceShort, qualityOrder2026, registryHeading } from './content-updates/registry-0912';
import { diiaCityTitle, financialSectorLine, ngoNoMonitoring, removePresaleAudit, reorganisationPostCut } from './content-updates/client-0912-evening';
import { businessPlanText, capitalMarketsService, diiaCityAdvantages } from './content-updates/old-site-0912-evening';
import { clientServicePhotos, industryPhotos, servicePhotos, servicePhotosStock, newTeamMembers, teamPhotos } from './content-updates/photos';
import { clientLogos, removeClients } from './content-updates/client-logos';
import { reportFiles } from './content-updates/report-files';
import { teamOrder } from './content-updates/team-order';
import { teamRegistryNumbers } from './content-updates/team-registry';

/**
 * One-time content changes for databases that already have content (the seed only fills an empty one).
 * Each update runs once: its id is remembered in the core store, so editors' later changes in Strapi stay.
 * On a freshly seeded database every update finds the content already as it should be and changes nothing.
 *
 * The updates themselves live in ./content-updates (one module per subject); this file is the registry and the runner.
 * New update: write its function there, add it to CONTENT_UPDATES with a new id (never reuse or reorder ids).
 */
export type { ContentUpdate } from './content-updates/shared';
export { HERO_VIDEO, MINING_VIDEO, heroMining } from './content-updates/hero-video';
export { INDUSTRY_PHOTOS, INDUSTRY_PHOTOS_DIR, SERVICE_PHOTOS_DIR, industryPhotos, servicePhotos, servicePhotosStock } from './content-updates/photos';
export { CLIENT_LOGOS_DIR, clientLogos } from './content-updates/client-logos';

const STORE_KEY = 'content-updates';

export const CONTENT_UPDATES: ContentUpdate[] = [
  { id: '2026-11-27-audit-focus', run: auditFocus },
  { id: '2026-11-27-brief-complete', run: briefComplete },
  { id: '2026-11-27-no-bios', run: noBiographies },
  { id: '2026-11-27-hero-video', run: heroVideo },
  { id: '2026-11-27-brief-verbatim', run: briefVerbatim },
  { id: '2026-12-07-report-files', run: reportFiles },
  { id: '2026-12-07-hero-mining', run: heroMining },
  { id: '2026-12-07-service-photos', run: servicePhotos },
  { id: '2026-12-07-industry-photos', run: industryPhotos },
  { id: '2026-12-07-service-photos-stock', run: servicePhotosStock },
  { id: '2026-12-07-client-logos', run: clientLogos },
  // The client's last three PDFs (07.12.2026, evening): the corrected 2023 report, the 2023 and 2024 statements.
  { id: '2026-12-07-report-files-rest', run: reportFiles },
  // Client 08.12.2026: Tsupryk first, Koval second, the rest alphabetically.
  { id: '2026-12-08-team-order', run: teamOrder },
  // Client 08.12.2026: photos for the consulting and legal services (only empty covers are filled).
  { id: '2026-12-08-service-photos-rest', run: servicePhotos },
  // Client 09.12.2026: service 13 renamed, «Галузі, з якими ми працюємо», team portraits shipped with the code,
  // «95% … продовжують співпрацю».
  { id: '2026-12-09-capital-markets-title', run: capitalMarketsTitle },
  { id: '2026-12-09-industries-with-whom', run: industriesWithWhom },
  { id: '2026-12-09-team-photos', run: teamPhotos },
  { id: '2026-12-09-stats-cooperation', run: statsCooperation },
  // Client 09.12.2026: transfer pricing out of the tax-consulting list, «Аудит кадрового обліку» in its place.
  { id: '2026-12-09-hr-records-audit', run: hrRecordsAudit },
  // Client 09.12.2026: Дністер, Екскомбуд and Rik Auto off the «Нам довіряють» strip.
  { id: '2026-12-09-remove-clients', run: removeClients },
  // Client 09.12.2026 (evening): the final wording of the four home stats; replaces «2026-12-09-stats-completed-tasks»
  // (shipped for an hour), which databases that ran it keep in their done list.
  { id: '2026-12-09-stats-wording', run: statsWording },
  // The rest of the team portraits and the two members added locally on 09.12.2026 («на енві досі одна фотка»).
  { id: '2026-12-09-team-members-new', run: newTeamMembers },
  { id: '2026-12-09-team-photos-rest', run: teamPhotos },
  // Client 09.12.2026: Дія Сіті second among the audit services; transfer pricing off the About list.
  { id: '2026-12-09-diia-city-second', run: diiaCitySecond },
  { id: '2026-12-09-about-no-transfer-pricing', run: aboutNoTransferPricing },
  // Client 09.12.2026: their own pictures for the statutory audit, tax consulting and business analysis (same file
  // names in seed-assets/services, so the shipped covers are swapped and an editor's own stays).
  { id: '2026-12-09-service-photos-pinterest', run: clientServicePhotos },
  // Client 09.12.2026: the 2018 posts of the old site off the blog.
  { id: '2026-12-09-remove-2018-posts', run: removeArticles2018 },
  // Client 09.12.2026 (evening): Дія Сіті title, issuers line, pre-sale audit folded into due diligence, post cut,
  // no financial monitoring for NGOs; old-site texts (Дія Сіті advantages, business plans, service 13); hero photo.
  { id: '2026-12-09-diia-city-title', run: diiaCityTitle },
  { id: '2026-12-09-financial-sector-line', run: financialSectorLine },
  { id: '2026-12-09-remove-presale-audit', run: removePresaleAudit },
  { id: '2026-12-09-reorganisation-post-cut', run: reorganisationPostCut },
  { id: '2026-12-09-ngo-no-monitoring', run: ngoNoMonitoring },
  { id: '2026-12-09-diia-city-advantages', run: diiaCityAdvantages },
  { id: '2026-12-09-business-plan-text', run: businessPlanText },
  { id: '2026-12-09-capital-markets-service', run: capitalMarketsService },
  { id: '2026-12-09-hero-image', run: heroImage },
  // Client 09.12.2026 (late): register heading «Номер в реєстрі аудиторів та САД 4463», short insurance line, order 36-кя.
  { id: '2026-12-09-registry-heading', run: registryHeading },
  { id: '2026-12-09-insurance-short', run: insuranceShort },
  { id: '2026-12-09-quality-order-2026', run: qualityOrder2026 },
  // Client 09.12.2026: «Надання впевненості» — the СІД check (investors' Special Investment Agreement).
  { id: '2026-12-09-assurance-sid', run: assuranceSid },
  // 10.12.2026: photos for «Охорона здоров’я» and «Діяльність професійних учасників ринку цінних паперів» (rows without one).
  { id: '2026-12-10-industry-photos-rest', run: industryPhotos },
  // 18.12.2026: «Реєстровий номер» instead of «Досвід» on the team cards.
  { id: '2026-12-18-team-registry-numbers', run: teamRegistryNumbers },
];

/** Runs every update this database hasn't had yet (after the seed, so a fresh database is marked as up to date too). */
export async function applyContentUpdates(strapi: Core.Strapi, updates: ContentUpdate[] = CONTENT_UPDATES) {
  const store = strapi.store({ type: 'core', name: 'bp' });
  const done = ((await store.get({ key: STORE_KEY })) as string[] | null) ?? [];
  for (const u of updates) {
    if (done.includes(u.id)) continue;
    const notes = await u.run(strapi);
    done.push(u.id);
    await store.set({ key: STORE_KEY, value: done });
    strapi.log.info(`[content] ${u.id}: ${notes.join('; ') || 'nothing to change'}`);
  }
}
