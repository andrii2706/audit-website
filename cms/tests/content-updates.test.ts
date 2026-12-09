import { describe, expect, it, vi } from 'vitest';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { applyContentUpdates, clientLogos, CONTENT_UPDATES, INDUSTRY_PHOTOS, industryPhotos, servicePhotosStock } from '../src/seed/updates';
import * as legacy from '../src/seed/legacy';
import * as structure from '../src/seed/structure';
import ukContent from '../src/seed/content/uk';
import { teamOrder } from '../src/seed/content-updates/team-order';
import { REMOVED_CLIENTS, removeClients } from '../src/seed/content-updates/client-logos';
import { aboutNoTransferPricing, capitalMarketsTitle, REMOVED_ARTICLES, removeArticles2018, diiaCitySecond, hrRecordsAudit, industriesWithWhom, statsCooperation, statsWording } from '../src/seed/content-updates/texts';
import { CLIENT_SERVICE_PHOTOS, clientServicePhotos, jpegSize, newTeamMembers, TEAM_PHOTOS, TEAM_PHOTOS_DIR, teamPhotos } from '../src/seed/content-updates/photos';

/** A strapi stand-in with just the core store the updates runner uses. */
function fakeStrapi(initial: string[] | null = null) {
  let value: unknown = initial;
  return {
    store: () => ({ get: async () => value, set: async ({ value: v }: { value: unknown }) => { value = v; } }),
    log: { info: vi.fn() },
    stored: () => value,
  };
}

describe('applyContentUpdates', () => {
  it('runs each update once and remembers it', async () => {
    const strapi = fakeStrapi();
    const run = vi.fn(async () => ['changed']);
    await applyContentUpdates(strapi as any, [{ id: 'a', run }]);
    await applyContentUpdates(strapi as any, [{ id: 'a', run }]);
    expect(run).toHaveBeenCalledTimes(1);
    expect(strapi.stored()).toEqual(['a']);
    expect(strapi.log.info).toHaveBeenCalledWith('[content] a: changed');
  });
  it('skips updates the database already had and runs only the new ones, in order', async () => {
    const strapi = fakeStrapi(['a']);
    const calls: string[] = [];
    const mk = (id: string) => ({ id, run: async () => { calls.push(id); return []; } });
    await applyContentUpdates(strapi as any, [mk('a'), mk('b'), mk('c')]);
    expect(calls).toEqual(['b', 'c']);
    expect(strapi.stored()).toEqual(['a', 'b', 'c']);
  });
  it('does not mark an update as done when it fails, so the next start retries it', async () => {
    const strapi = fakeStrapi();
    await expect(applyContentUpdates(strapi as any, [{ id: 'x', run: async () => { throw new Error('db down'); } }])).rejects.toThrow('db down');
    expect(strapi.stored()).toBeNull();
  });
  it('ships the 27.11.2026 audit-focus update with a unique id', () => {
    const ids = CONTENT_UPDATES.map((u) => u.id);
    expect(ids).toContain('2026-11-27-audit-focus');
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('2026-11-27-brief-complete', () => {
  const run = CONTENT_UPDATES.find((u) => u.id === '2026-11-27-brief-complete')!.run;
  /** Documents service stand-in: one homepage and the consulting category per locale. */
  function fakeDocs(reasons: Record<string, { title: string; text: string }[]>, intro: Record<string, string>) {
    const updates: { uid: string; locale: string; data: any }[] = [];
    const strapi = {
      contentType: () => ({ options: { draftAndPublish: false } }),
      documents: (uid: string) => ({
        findFirst: async ({ locale }: any) =>
          uid.includes('homepage') ? { documentId: 'h', reasons: reasons[locale] } : { documentId: 'c', intro: intro[locale] },
        update: async ({ locale, data }: any) => { updates.push({ uid, locale, data }); },
      }),
    };
    return { strapi, updates };
  }

  it('adds «15+ років досвіду» first and «Оптимальна вартість» before the English item, replaces the old consulting intro', async () => {
    const r = (title: string) => ({ title, text: '…' });
    const { strapi, updates } = fakeDocs(
      { uk: [r('Бездоганна репутація'), r('Можемо співпрацювати англійською мовою')], en: [r('Impeccable reputation')] },
      {
        uk: 'Стратегічні рішення для складних фінансових та податкових завдань: допомагаємо приймати правильні управлінські рішення й мінімізувати ризики.',
        en: 'An editor wrote this.',
      },
    );
    await run(strapi as any);
    const ukHome = updates.find((u) => u.uid.includes('homepage') && u.locale === 'uk')!;
    expect(ukHome.data.reasons.map((x: any) => x.title)).toEqual(['15+ років досвіду', 'Бездоганна репутація', 'Оптимальна вартість', 'Можемо співпрацювати англійською мовою']);
    const enHome = updates.find((u) => u.uid.includes('homepage') && u.locale === 'en')!;
    expect(enHome.data.reasons.map((x: any) => x.title)).toEqual(['15+ years of experience', 'Impeccable reputation', 'Optimal cost']);
    expect(updates.find((u) => u.uid.includes('category') && u.locale === 'uk')!.data.intro).toMatch(/Ми допомагаємо власникам/);
    // An intro an editor changed stays.
    expect(updates.find((u) => u.uid.includes('category') && u.locale === 'en')).toBeUndefined();
  });

  it('changes nothing when the items are already there', async () => {
    const r = (title: string) => ({ title, text: '…' });
    const { strapi, updates } = fakeDocs(
      { uk: [r('15+ років досвіду'), r('Оптимальна вартість')], en: [r('15+ years of experience'), r('Optimal cost')] },
      { uk: 'x', en: 'y' },
    );
    await run(strapi as any);
    expect(updates).toEqual([]);
  });
});

describe('2026-11-27-no-bios', () => {
  it('clears every biography in both languages and leaves members without one alone', async () => {
    const run = CONTENT_UPDATES.find((u) => u.id === '2026-11-27-no-bios')!.run;
    const people: Record<string, { documentId: string; bio: string | null }[]> = {
      uk: [{ documentId: 'a', bio: 'Текст' }, { documentId: 'b', bio: null }],
      en: [{ documentId: 'a', bio: 'Text' }],
    };
    const updates: any[] = [];
    const strapi = {
      contentType: () => ({ options: { draftAndPublish: false } }),
      documents: () => ({
        findMany: async ({ locale }: any) => people[locale],
        update: async (args: any) => { updates.push(args); },
      }),
    };
    expect(await run(strapi as any)).toEqual(['biographies removed: 2']);
    expect(updates).toEqual([
      { documentId: 'a', locale: 'uk', data: { bio: null } },
      { documentId: 'a', locale: 'en', data: { bio: null } },
    ]);
  });
});

describe('2026-11-27-hero-video', () => {
  const run = CONTENT_UPDATES.find((u) => u.id === '2026-11-27-hero-video')!.run;
  const fake = (heroVideo: unknown, root: string) => {
    const uploads: any[] = [];
    const updates: any[] = [];
    return {
      uploads,
      updates,
      strapi: {
        dirs: { app: { root } },
        contentType: () => ({ options: { draftAndPublish: false } }),
        documents: () => ({
          findFirst: async () => ({ documentId: 'h', heroVideo }),
          update: async (a: any) => { updates.push(a); },
        }),
        plugin: () => ({ service: () => ({ upload: async (a: any) => { uploads.push(a); return [{ id: 7 }]; } }) }),
      },
    };
  };

  it('keeps a video an editor already chose', async () => {
    const f = fake({ id: 1 }, process.cwd());
    expect(await run(f.strapi as any)).toEqual(['home page already has a video, kept']);
    expect(f.uploads).toEqual([]);
  });
  it('uploads the shipped file and puts it on the home page in both languages', async () => {
    const f = fake(null, process.cwd());
    await run(f.strapi as any);
    expect(f.uploads[0].files.mimetype).toBe('video/mp4');
    expect(f.updates.map((u) => [u.locale, u.data.heroVideo])).toEqual([['uk', 7], ['en', 7]]);
  });
  it('fails loudly (and is retried next start) when the file is missing', async () => {
    const f = fake(null, '/nowhere');
    await expect(run(f.strapi as any)).rejects.toThrow('not found');
  });
});

describe('2026-11-27-brief-verbatim', () => {
  const run = CONTENT_UPDATES.find((u) => u.id === '2026-11-27-brief-verbatim')!.run;
  function fakeAll() {
    const updates: { uid: string; locale: string; data: any }[] = [];
    const strapi = {
      contentType: () => ({ options: { draftAndPublish: false } }),
      documents: (uid: string) => ({
        findFirst: async ({ filters }: any) => ({ documentId: `${uid}:${filters?.slug ?? 'single'}` }),
        update: async ({ locale, data }: any) => { updates.push({ uid, locale, data }); },
      }),
    };
    return { strapi, updates };
  }
  const pick = (updates: any[], uid: string, locale: string) => updates.find((u) => u.uid.includes(uid) && u.locale === locale);

  it('writes the brief texts word for word, typos included', async () => {
    const { strapi, updates } = fakeAll();
    const notes = await run(strapi as any);
    expect(notes).toHaveLength(2);
    const ukHome = pick(updates, 'homepage', 'uk')!.data;
    expect(ukHome.whyTitle).toBe('Чому обирають нас?');
    expect(ukHome.estimateText).toBe('Ми завжди на зв’язку з вами. Надішліть ваше звернення і ми надамо зворотній звязок.');
    // The seed carries the client's correction of 09.12.2026 («продовжують співпрацю»).
    expect(ukHome.statsText).toMatch(/95% яких продовжують співпрацю\./);
    expect(ukHome.stats.map((s: any) => s.value)).toEqual(['1000+', '15+', 'у 12+', '95%']);
    expect(ukHome.industries).toHaveLength(9);
    expect(ukHome.reasons.map((r: any) => r.title)).not.toContain('Підтверджена якість');
    const ukGlobal = pick(updates, 'global', 'uk')!.data;
    expect(ukGlobal.workingHours).toBe('Понеділок-п’ятниця 9-00 -18.30, без обіду');
    const svc = updates.filter((u) => u.uid.includes('service') && u.locale === 'uk').map((u) => u.data);
    const obov = svc.find((d) => d.deliverablesTitle === 'Професійно проводимо:')!;
    expect(obov.excerpt).toMatch(/^Ми маємо всі необхідні дозволи/);
    expect(obov.deliverables).toHaveLength(4);
    expect(svc.find((d) => d.title === 'Узгоджені процедури')!.pageTitle).toBe('Узгоджені аудиторські процедури');
    const cats = updates.filter((u) => u.uid.includes('category') && u.locale === 'uk').map((u) => u.data.intro);
    expect(cats).toEqual(expect.arrayContaining(['Наші аудиторські послуги включають:', 'Напрями правової підтримки:']));
    const en = updates.filter((u) => u.uid.includes('category') && u.locale === 'en').map((u) => u.data.intro);
    expect(en).toContain('Areas of legal support:');
  });

  it('skips documents the database does not have', async () => {
    const updates: any[] = [];
    const strapi = {
      contentType: () => ({ options: { draftAndPublish: false } }),
      documents: () => ({ findFirst: async () => null, update: async (a: any) => { updates.push(a); } }),
    };
    expect(await run(strapi as any)).toEqual([expect.stringMatching(/^uk: 0 services/), expect.stringMatching(/^en: 0 services/)]);
    expect(updates).toEqual([]);
  });
});

describe('2026-12-07-report-files', () => {
  const run = CONTENT_UPDATES.find((u) => u.id === '2026-12-07-report-files')!.run;
  /** `entries`: report key → { file } of its published uk entry; a key that's missing = no published entry. */
  const fake = (entries: Record<string, { file: unknown } | undefined>, root = process.cwd()) => {
    const uploads: any[] = [];
    const updates: any[] = [];
    const key = (f: any) => legacy.reports.find((r) => r.year === f.year && r.isCorrection === f.isCorrection && r.docType === f.docType)!.key;
    return {
      uploads,
      updates,
      strapi: {
        dirs: { app: { root } },
        contentType: () => ({ options: { draftAndPublish: true } }),
        documents: () => ({
          findFirst: async (a: any) => {
            const k = key(a.filters);
            return entries[k] ? { documentId: k, ...entries[k] } : null;
          },
          findOne: async (a: any) => ({ documentId: a.documentId, locale: a.locale }),
          update: async (a: any) => { updates.push(a); },
        }),
        plugin: () => ({ service: () => ({ upload: async (a: any) => { uploads.push(a); return [{ id: 100 + uploads.length }]; } }) }),
      },
    };
  };
  const withFile = legacy.reports.filter((r) => r.file);

  it('every report with a shipped file has it in cms/seed-assets/reports', () => {
    expect(withFile.length).toBe(14); // every entry has its file since 07.12.2026 (evening)
    expect(legacy.reports.every((r) => r.file)).toBe(true);
    for (const r of withFile) expect(fs.existsSync(path.join(process.cwd(), 'seed-assets', 'reports', r.file!)), r.file).toBe(true);
    expect(new Set(withFile.map((r) => r.file)).size).toBe(withFile.length);
  });
  it('attaches each PDF to its entry in both languages and publishes it', async () => {
    const f = fake(Object.fromEntries(withFile.map((r) => [r.key, { file: null }])));
    expect(await run(f.strapi as any)).toEqual(['report files attached: 14']);
    expect(f.uploads.map((u) => u.files.mimetype)).toEqual(Array(14).fill('application/pdf'));
    expect(f.uploads[0].data.fileInfo).toEqual({ name: 'zvit-pro-prozorist-2025.pdf', alternativeText: 'Звіт про прозорість за 2025 рік' });
    const r2020c = f.updates.filter((u) => u.documentId === 'r2020c');
    expect(r2020c.map((u) => [u.locale, u.status])).toEqual([['uk', 'published'], ['en', 'published']]);
    expect(f.uploads.map((u) => u.files.originalFilename)).toEqual(withFile.map((r) => r.file));
    expect(r2020c.map((u) => u.data.file)).toEqual([100 + 1 + withFile.findIndex((r) => r.key === 'r2020c')].concat(100 + 1 + withFile.findIndex((r) => r.key === 'r2020c')));
  });
  it("keeps an editor's file and skips deleted or unpublished entries", async () => {
    const f = fake({ r2025: { file: { id: 1 } }, r2019: { file: null } });
    expect(await run(f.strapi as any)).toEqual([
      'report files attached: 1',
      "kept editors' files: 1",
      'no published entry: r2024c, r2024, b2024, r2023c, r2023, b2023, r2022, b2022, r2021, r2020c, r2020, r2019c',
    ]);
    expect(f.uploads.map((u) => u.files.originalFilename)).toEqual(['zvit-pro-prozorist-2019.pdf']);
  });
  it('fails loudly (and is retried next start) when a file is missing', async () => {
    const f = fake({ r2025: { file: null } }, '/nowhere');
    await expect(run(f.strapi as any)).rejects.toThrow('not found');
  });
});

describe('2026-12-07-report-files-rest', () => {
  it('runs the same attaching again, for databases that already ran the first one', () => {
    const first = CONTENT_UPDATES.find((u) => u.id === '2026-12-07-report-files')!;
    const rest = CONTENT_UPDATES.find((u) => u.id === '2026-12-07-report-files-rest')!;
    expect(rest.run).toBe(first.run);
    expect(CONTENT_UPDATES.indexOf(rest)).toBeGreaterThan(CONTENT_UPDATES.indexOf(first));
  });
});

describe('2026-12-07-hero-mining', () => {
  const run = CONTENT_UPDATES.find((u) => u.id === '2026-12-07-hero-mining')!.run;
  const fake = (heroVideo: unknown) => {
    const uploads: any[] = [];
    const updates: any[] = [];
    return {
      uploads,
      updates,
      strapi: {
        dirs: { app: { root: process.cwd() } },
        contentType: () => ({ options: { draftAndPublish: false } }),
        documents: () => ({ findFirst: async () => ({ documentId: 'h', heroVideo }), update: async (a: any) => { updates.push(a); } }),
        plugin: () => ({ service: () => ({ upload: async (a: any) => { uploads.push(a); return [{ id: 9 }]; } }) }),
      },
    };
  };
  it('replaces the shipped signing video with the mining one in both languages', async () => {
    const f = fake({ name: 'hero-signing.mp4' });
    expect(await run(f.strapi as any)).toEqual(['home page video: hero-mining.mp4']);
    expect(f.uploads[0].files.originalFilename).toBe('hero-mining.mp4');
    expect(f.updates.map((u) => [u.locale, u.data.heroVideo])).toEqual([['uk', 9], ['en', 9]]);
  });
  it("keeps a video an editor chose; an empty field gets the mining video", async () => {
    const kept = fake({ name: 'our-office.mp4' });
    expect(await run(kept.strapi as any)).toEqual(['home page video «our-office.mp4» kept']);
    expect(kept.uploads).toEqual([]);
    const empty = fake(null);
    await run(empty.strapi as any);
    expect(empty.uploads).toHaveLength(1);
  });
});

describe('2026-12-07-service-photos', () => {
  const run = CONTENT_UPDATES.find((u) => u.id === '2026-12-07-service-photos')!.run;
  const photos = fs.readdirSync(path.join(process.cwd(), 'seed-assets', 'services')).filter((f) => f.endsWith('.jpg'));
  const fake = (covers: Record<string, unknown>, root = process.cwd()) => {
    const uploads: any[] = [];
    const updates: any[] = [];
    return {
      uploads,
      updates,
      strapi: {
        dirs: { app: { root } },
        contentType: () => ({ options: { draftAndPublish: true } }),
        documents: () => ({
          findFirst: async (a: any) => (a.filters.slug in covers ? { documentId: a.filters.slug, title: `T ${a.filters.slug}`, cover: covers[a.filters.slug] } : null),
          findOne: async (a: any) => ({ documentId: a.documentId }),
          update: async (a: any) => { updates.push(a); },
        }),
        plugin: () => ({ service: () => ({ upload: async (a: any) => { uploads.push(a); return [{ id: uploads.length }]; } }) }),
      },
    };
  };
  it('ships a photo for every audit service of the seed', () => {
    const audit = structure.services.filter((s) => s.cat === 'audit').map((s) => s.slug);
    for (const slug of [...audit, 'audyt-dlia-nktspfr']) expect(photos, slug).toContain(`${slug}.jpg`);
  });
  it('puts each photo on its service in both languages, keeps an editor\'s photo, lists unknown slugs', async () => {
    const covers: Record<string, unknown> = Object.fromEntries(photos.map((f) => [f.replace('.jpg', ''), null]));
    covers['obovyazkovyy-audyt'] = { id: 1 };
    delete covers['taksonomiia-xbrl'];
    const f = fake(covers);
    expect(await run(f.strapi as any)).toEqual([`service photos attached: ${photos.length - 2}`, "kept editors' photos: 1", 'no such service: taksonomiia-xbrl']);
    expect(f.uploads.every((u) => u.files.mimetype === 'image/jpeg')).toBe(true);
    const due = f.updates.filter((u) => u.documentId === 'due-diligence');
    expect(due.map((u) => [u.locale, u.status])).toEqual([['uk', 'published'], ['en', 'published']]);
  });
  it('does nothing without the folder', async () => {
    const f = fake({}, '/nowhere');
    expect(await run(f.strapi as any)).toEqual(['service photos attached: 0']);
  });
});

describe('clientLogos (2026-12-07-client-logos)', () => {
  const fake = (logos: Record<string, unknown>, shipped: string[]) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-logos-'));
    fs.mkdirSync(path.join(root, 'seed-assets', 'clients'), { recursive: true });
    for (const f of shipped) fs.writeFileSync(path.join(root, 'seed-assets', 'clients', f), 'x');
    const uploads: any[] = [];
    const updates: any[] = [];
    return {
      uploads,
      updates,
      strapi: {
        dirs: { app: { root } },
        contentType: () => ({ options: { draftAndPublish: false } }),
        documents: () => ({
          findFirst: async (a: any) => (a.filters.name in logos ? { documentId: a.filters.name, logo: logos[a.filters.name] } : null),
          findOne: async (a: any) => ({ documentId: a.documentId }),
          update: async (a: any) => { updates.push(a); },
          create: async (a: any) => { updates.push({ created: true, ...a }); return { documentId: `new-${a.data.name}` }; },
        }),
        plugin: () => ({ service: () => ({ upload: async (a: any) => { uploads.push(a); return [{ id: uploads.length }]; } }) }),
      },
    };
  };
  it('creates a client the database does not have yet (WIG) with its logo, in both languages', async () => {
    const wig = legacy.clients.find((c) => c.name.startsWith('WIG'))!;
    const f = fake({}, [path.basename(wig.sourceUrl)]);
    const out = await clientLogos(f.strapi as any);
    expect(out[1]).toBe('clients added: 1');
    expect(f.uploads[0].files.mimetype).toBe('image/gif');
    expect(f.updates[0]).toMatchObject({ created: true, locale: 'uk', data: { name: wig.name, logo: 1, order: legacy.clients.length } });
    expect(f.updates[1]).toMatchObject({ documentId: `new-${wig.name}`, locale: 'en', data: { name: wig.name, logo: 1 } });
  });
  it('attaches each shipped logo to its client in both languages; keeps an editor\'s logo; lists what is not shipped', async () => {
    const [a, b, c] = legacy.clients;
    const f = fake({ [a.name]: null, [b.name]: { id: 5 }, [c.name]: null }, [path.basename(a.sourceUrl), path.basename(b.sourceUrl)]);
    const out = await clientLogos(f.strapi as any);
    expect(out[0]).toBe('client logos attached: 1');
    expect(out[1]).toBe("kept editors' logos: 1");
    expect(out[2]).toContain(path.basename(c.sourceUrl));
    expect(f.uploads[0].files.originalFilename).toBe(path.basename(a.sourceUrl));
    expect(f.uploads[0].data.fileInfo.alternativeText).toBe(a.name);
    expect(f.updates.map((u) => [u.documentId, u.locale, u.data.logo])).toEqual([[a.name, 'uk', 1], [a.name, 'en', 1]]);
  });
});

describe('industryPhotos (2026-12-07-industry-photos)', () => {
  const fake = (rows: Record<string, { text: string; image?: unknown }[]>) => {
    const uploads: any[] = [];
    const updates: any[] = [];
    return {
      uploads,
      updates,
      strapi: {
        dirs: { app: { root: process.cwd() } },
        contentType: () => ({ options: { draftAndPublish: false } }),
        documents: () => ({
          findFirst: async (a: any) => ({ documentId: 'h', industries: rows[a.locale] }),
          update: async (a: any) => { updates.push(a); },
        }),
        plugin: () => ({ service: () => ({ upload: async (a: any) => { uploads.push(a); return [{ id: uploads.length }]; } }) }),
      },
    };
  };
  it('every shipped file exists; puts each photo on its row in both languages, keeps texts and an editor\'s picture', async () => {
    for (const f of Object.values(INDUSTRY_PHOTOS)) if (f) expect(fs.existsSync(path.join(process.cwd(), 'seed-assets', 'industries', f))).toBe(true);
    const f = fake({
      uk: [{ text: 'Видобування' }, { text: 'Сфера ІТ' }, { text: 'Харчова промисловість', image: { id: 77 } }],
      en: [{ text: 'Mining' }, { text: 'IT' }, { text: 'Food industry' }],
    });
    expect(await industryPhotos(f.strapi as any)).toEqual(['industry photos: 2 files, 2 languages updated']);
    expect(f.uploads.map((u) => u.files.originalFilename)).toEqual(['mining.jpg', 'agro.jpg']);
    expect(f.updates.map((u) => [u.locale, u.data.industries])).toEqual([
      ['uk', [{ text: 'Видобування', image: 1 }, { text: 'Сфера ІТ', image: null }, { text: 'Харчова промисловість', image: 77 }]],
      ['en', [{ text: 'Mining', image: 1 }, { text: 'IT', image: null }, { text: 'Food industry', image: 2 }]],
    ]);
  });
});

describe('servicePhotosStock (2026-12-07-service-photos-stock)', () => {
  it('swaps a previously shipped cover (same name, other size), fills an empty one, keeps an editor\'s and a current one', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-stock-'));
    const dir = path.join(root, 'seed-assets', 'services');
    fs.mkdirSync(dir, { recursive: true });
    for (const f of ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg']) fs.writeFileSync(path.join(dir, f), Buffer.alloc(50_000));
    const covers: Record<string, unknown> = { a: { name: 'a.jpg', size: 92.1 }, b: null, c: { name: 'our-photo.jpg', size: 10 }, d: { name: 'd.jpg', size: 50 } };
    const uploads: any[] = [];
    const updates: any[] = [];
    const strapi = {
      dirs: { app: { root } },
      contentType: () => ({ options: { draftAndPublish: true } }),
      documents: () => ({
        findFirst: async (a: any) => ({ documentId: a.filters.slug, title: a.filters.slug, cover: covers[a.filters.slug] }),
        findOne: async (a: any) => ({ documentId: a.documentId }),
        update: async (a: any) => { updates.push(a); },
      }),
      plugin: () => ({ service: () => ({ upload: async (a: any) => { uploads.push(a); return [{ id: uploads.length }]; } }) }),
    };
    expect(await servicePhotosStock(strapi as any)).toEqual(['service photos set: 2', 'kept: 2']);
    expect(uploads.map((u) => u.files.originalFilename)).toEqual(['a.jpg', 'b.jpg']);
    expect(updates.map((u) => [u.documentId, u.locale, u.status])).toEqual([['a', 'uk', 'published'], ['a', 'en', 'published'], ['b', 'uk', 'published'], ['b', 'en', 'published']]);
  });
});

describe('team order (client 08.12.2026)', () => {
  const schema = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/api/team-member/content-types/team-member/schema.json'), 'utf8'));
  const uk = ukContent.team;

  it('pins Tsupryk first and Koval second; the rest share one value; new members get none (they go last)', () => {
    expect(structure.teamOrder).toHaveLength(structure.teamCount);
    const pinned = structure.teamOrder.map((o, k) => [o, uk[k].name] as const).filter(([o]) => o < structure.TEAM_ORDER_REST);
    expect(pinned.sort(([a], [b]) => a - b).map(([, name]) => name)).toEqual(['Цуприк Наталія Андріївна', 'Коваль Андрій Іванович']);
    expect(schema.attributes.order.default).toBeUndefined();
  });

  it('writes the order into both languages of each member it finds and lists the ones it does not', async () => {
    const updates: { documentId: string; locale: string; order: unknown }[] = [];
    const strapi = {
      contentType: () => ({ options: { draftAndPublish: false } }),
      documents: () => ({
        findFirst: async ({ filters }: { filters: { name: string } }) =>
          filters.name === uk[1].name ? null : { documentId: `doc-${uk.findIndex((m) => m.name === filters.name)}` },
        update: async ({ documentId, locale, data }: { documentId: string; locale: string; data: { order: unknown } }) => {
          updates.push({ documentId, locale, order: data.order });
        },
      }),
    };
    const notes = await teamOrder(strapi as any);
    expect(notes).toEqual([`team order set: ${uk.length - 1}`, `not found: ${uk[1].name}`]);
    expect(updates).toContainEqual({ documentId: 'doc-0', locale: 'uk', order: 1 });
    expect(updates).toContainEqual({ documentId: 'doc-0', locale: 'en', order: 1 });
    expect(updates).toContainEqual({ documentId: 'doc-2', locale: 'en', order: 2 });
    expect(updates.filter((u) => u.documentId === 'doc-1')).toEqual([]);
  });
});

describe('client edits of 09.12.2026', () => {
  /** One document per locale, as `docs[locale]`; records every update. */
  const fakeDocs = (docs: Record<string, any>) => {
    const updates: { locale: string; data: any }[] = [];
    const uploads: any[] = [];
    const strapi = {
      dirs: { app: { root: process.cwd() } },
      contentType: () => ({ options: { draftAndPublish: false } }),
      documents: () => ({
        findFirst: async ({ locale }: any) => docs[locale] ?? null,
        update: async ({ locale, data }: any) => { updates.push({ locale, data }); },
      }),
      plugin: () => ({ service: () => ({ upload: async (a: any) => { uploads.push(a); return [{ id: 9 }]; } }) }),
    };
    return { strapi, updates, uploads };
  };

  it('renames service 13 and its English search title, but only while they hold the shipped wording', async () => {
    const f = fakeDocs({
      uk: { documentId: 's', title: 'Обов’язковий аудит для НКЦПФР' },
      en: { documentId: 's', title: 'Statutory Audit for the National Securities and Stock Market Commission', seo: { id: 3, metaTitle: 'Statutory audit for the NSSMC', metaDescription: 'd' } },
    });
    expect(await capitalMarketsTitle(f.strapi as any)).toEqual(['uk: title', 'en: title, seo']);
    expect(f.updates[0].data.title).toBe('Аудит для ринку капіталів та ринку фінансових послуг');
    expect(f.updates[1].data.title).toBe('Audit for the Capital Markets and the Financial Services Market');
    expect(f.updates[1].data.seo).toMatchObject({ metaTitle: 'Audit for the capital and financial services markets', metaDescription: expect.any(String) });
    expect(f.updates[1].data.seo).not.toHaveProperty('id');
    const own = fakeDocs({ uk: { documentId: 's', title: 'Свій заголовок' } });
    expect(await capitalMarketsTitle(own.strapi as any)).toEqual(['nothing to change']);
  });

  it('changes «в яких» to «з якими» only in the shipped heading', async () => {
    const f = fakeDocs({ uk: { documentId: 'h', industriesTitle: 'Галузі, в яких ми працюємо' } });
    expect(await industriesWithWhom(f.strapi as any)).toEqual(['heading changed']);
    expect(f.updates).toEqual([{ locale: 'uk', data: { industriesTitle: 'Галузі, з якими ми працюємо' } }]);
    const own = fakeDocs({ uk: { documentId: 'h', industriesTitle: 'Наші галузі' } });
    expect(await industriesWithWhom(own.strapi as any)).toEqual(['kept the heading']);
  });

  it('rewrites the 95 % label and sentence, keeps the other stats and paragraphs', async () => {
    const f = fakeDocs({
      uk: {
        documentId: 'h',
        stats: [{ id: 1, value: '+15', label: 'років' }, { id: 2, value: '95%', label: 'задоволених клієнтів повертається' }],
        statsText: 'Перший абзац.\n\nЩоденно якість наших послуг підтверджують задоволені клієнти, 95% яких повертається.\n\nТретій.',
      },
      en: { documentId: 'h', stats: [{ value: '95%', label: 'An editor wrote this' }], statsText: 'Own text.' },
    });
    expect(await statsCooperation(f.strapi as any)).toEqual(['uk: stats, statsText']);
    const { data } = f.updates[0];
    expect(data.stats).toEqual([{ value: '+15', label: 'років' }, { value: '95%', label: 'клієнтів повертаються та продовжують співпрацю' }]);
    expect(data.statsText).toBe('Перший абзац.\n\nЩоденно якість наших послуг підтверджують задоволені клієнти, 95% яких продовжують співпрацю.\n\nТретій.');
  });

  it('ships every team portrait and puts it on members without a photo, in the languages each member has', async () => {
    for (const file of Object.values(TEAM_PHOTOS)) expect(fs.existsSync(path.join(process.cwd(), 'seed-assets', TEAM_PHOTOS_DIR, file))).toBe(true);
    // Tsupryk has her own photo, Koval has both languages, Prodan only Ukrainian; the rest are not in this database.
    const members: Record<string, { documentId: string; photo: unknown; locales: string[] }> = {
      'Цуприк Наталія Андріївна': { documentId: 't', photo: { id: 4 }, locales: ['uk', 'en'] },
      'Коваль Андрій Іванович': { documentId: 'k', photo: null, locales: ['uk', 'en'] },
      'Анастасія Продан': { documentId: 'p', photo: null, locales: ['uk'] },
    };
    const updates: any[] = [];
    const uploads: any[] = [];
    const strapi = {
      dirs: { app: { root: process.cwd() } },
      contentType: () => ({ options: { draftAndPublish: false } }),
      documents: () => ({
        findFirst: async ({ filters }: any) => members[filters.name] ?? null,
        findOne: async ({ documentId, locale }: any) =>
          Object.values(members).find((m) => m.documentId === documentId && m.locales.includes(locale)) ?? null,
        update: async ({ documentId, locale, data }: any) => { updates.push([documentId, locale, data.photo]); },
      }),
      plugin: () => ({ service: () => ({ upload: async (a: any) => { uploads.push(a); return [{ id: uploads.length }]; } }) }),
    };
    const notes = await teamPhotos(strapi as any);
    expect(notes).toContain('kept own photo: Цуприк Наталія Андріївна');
    expect(notes.filter((n) => n.startsWith('photo:'))).toEqual(['photo: Коваль Андрій Іванович', 'photo: Анастасія Продан']);
    expect(uploads.map((u) => u.files.originalFilename)).toEqual(['koval.jpg', 'prodan.jpg']);
    expect(updates).toEqual([['k', 'uk', 1], ['k', 'en', 1], ['p', 'uk', 2]]);
  });

  it('creates the members added locally where a database lacks them, in Ukrainian, without an order', async () => {
    const created: any[] = [];
    const strapi = {
      documents: () => ({
        findFirst: async ({ filters }: any) => (filters.name === 'Маркіян Бурак' ? { documentId: 'b' } : null),
        create: async (a: any) => { created.push(a); return { documentId: 'new' }; },
      }),
    };
    expect(await newTeamMembers(strapi as any)).toEqual(['members added: Анастасія Продан']);
    expect(created).toEqual([{ locale: 'uk', data: { name: 'Анастасія Продан', role: 'сертифікований аудитор' } }]);
  });

  it('replaces the transfer-pricing item of the tax-consulting list, keeps the other items and an editor\'s list', async () => {
    const item = (text: string) => ({ type: 'list-item', children: [{ type: 'text', text }] });
    const list = (...texts: string[]) => [{ type: 'paragraph', children: [{ type: 'text', text: 'Вступ' }] }, { type: 'list', format: 'unordered', children: texts.map(item) }];
    const f = fakeDocs({
      uk: { documentId: 's', description: list('Виправлення помилок в податковій звітності;', 'Питань трансферного ціноутворення (консультації щодо складання звіту та обгрунтування методу);') },
      en: { documentId: 's', description: list('An editor rewrote this list.') },
    });
    expect(await hrRecordsAudit(f.strapi as any)).toEqual(['uk: list item replaced']);
    expect(f.updates).toEqual([{ locale: 'uk', data: { description: list('Виправлення помилок в податковій звітності;', 'Аудит кадрового обліку;') } }]);
  });

  it('rewrites the shipped home stats (any earlier wording) to the final one, keeps an editor\'s stat', async () => {
    const f = fakeDocs({
      uk: {
        documentId: 'h',
        stats: [
          { id: 1, value: '+1000', label: 'виконаних завдань' },
          { id: 2, value: '+15', label: 'років на ринку аудиторських послуг' },
          { id: 3, value: '20', label: 'Свій показник' },
          { id: 4, value: '95%', label: 'задоволених клієнтів повертається' },
        ],
      },
      en: { documentId: 'h', stats: [{ value: '+1000', label: 'An editor wrote this' }] },
    });
    expect(await statsWording(f.strapi as any)).toEqual(['uk: 3 stats']);
    expect(f.updates).toEqual([{ locale: 'uk', data: { stats: [
      { value: '1000+', label: 'успішних проєктів з аудиту та надання впевненості' },
      { value: '15+', label: 'років досвіду на ринку аудиторських послуг' },
      { value: '20', label: 'Свій показник' },
      { value: '95%', label: 'клієнтів повертаються та продовжують співпрацю' },
    ] } }]);
  });
  it('deletes the removed clients in every language and keeps them out of the seed', async () => {
    const deleted: any[] = [];
    const strapi = {
      documents: () => ({
        findFirst: async ({ filters }: any) => (filters.name === 'Екскомбуд' ? null : { documentId: `d-${filters.name}` }),
        delete: async (a: any) => { deleted.push(a); },
      }),
    };
    expect(await removeClients(strapi as any)).toEqual(['clients removed: Дністер, Rik Auto']);
    expect(deleted).toEqual([{ documentId: 'd-Дністер', locale: '*' }, { documentId: 'd-Rik Auto', locale: '*' }]);
    for (const name of REMOVED_CLIENTS) expect(legacy.clients.map((c) => c.name)).not.toContain(name);
  });

  it('puts the Дія Сіті check second among the audit services and on the home tiles', async () => {
    const writes: any[] = [];
    const strapi = { db: { query: () => ({ updateMany: async (a: any) => { writes.push(a); } }) } };
    await diiaCitySecond(strapi as any);
    const bySlug = Object.fromEntries(writes.map((w) => [w.where.slug, w.data]));
    expect(bySlug['obovyazkovyy-audyt']).toMatchObject({ order: 1, homeOrder: 1 });
    expect(bySlug['perevirka-zvitu-diia-city']).toMatchObject({ order: 2, homeOrder: 2, homeFeatured: true });
    expect(bySlug['initsiatyvnyy-audyt']).toMatchObject({ order: 3, homeOrder: 3 });
  });

  it('drops the transfer-pricing items from the About list, keeps the rest', async () => {
    const list = (...texts: string[]) => [{ type: 'list', format: 'unordered', children: texts.map((text) => ({ type: 'list-item', children: [{ type: 'text', text }] })) }];
    const f = fakeDocs({
      uk: { documentId: 'a', intro: list('трансформація звітності за МСФЗ', 'підготовка документації з трансферного ціноутворення', 'підготовка обґрунтувань, вибір методу, консультування по контрольованих операціях') },
      en: { documentId: 'a', intro: list('review of interim financial statements') },
    });
    expect(await aboutNoTransferPricing(f.strapi as any)).toEqual(['uk: 2 items removed']);
    expect(f.updates).toEqual([{ locale: 'uk', data: { intro: list('трансформація звітності за МСФЗ') } }]);
  });

  it('reads JPEG dimensions and swaps only covers that still hold the earlier shipped photo', async () => {
    const dir = path.join(process.cwd(), 'seed-assets', 'services');
    expect(jpegSize(fs.readFileSync(path.join(dir, 'obovyazkovyy-audyt.jpg')))).toEqual({ width: 1024, height: 1024 });
    expect(jpegSize(fs.readFileSync(path.join(dir, 'podatkovyi-konsaltynh.jpg')))).toEqual({ width: 720, height: 1280 });
    const covers: Record<string, unknown> = {
      'obovyazkovyy-audyt': { name: 'obovyazkovyy-audyt.jpg', width: 1600, height: 1067 }, // the Pexels photo → swapped
      'podatkovyi-konsaltynh': { name: 'podatkovyi-konsaltynh.jpg', width: 720, height: 1280 }, // already the new one
      'kompleksnyi-analiz-diialnosti': { name: 'own.png', width: 10, height: 10 }, // an editor's → kept
    };
    const updates: any[] = [];
    const strapi = {
      dirs: { app: { root: process.cwd() } },
      contentType: () => ({ options: { draftAndPublish: false } }),
      documents: () => ({
        findFirst: async ({ filters }: any) => ({ documentId: filters.slug, title: filters.slug, cover: covers[filters.slug] }),
        findOne: async ({ documentId }: any) => ({ documentId }),
        update: async (a: any) => { updates.push([a.documentId, a.locale, a.data.cover]); },
      }),
      plugin: () => ({ service: () => ({ upload: async () => [{ id: 7 }] }) }),
    };
    expect(CLIENT_SERVICE_PHOTOS).toHaveLength(3);
    expect(await clientServicePhotos(strapi as any)).toEqual(['client photos set: obovyazkovyy-audyt']);
    expect(updates).toEqual([['obovyazkovyy-audyt', 'uk', 7], ['obovyazkovyy-audyt', 'en', 7]]);
  });

  it('deletes the 2018 posts in every language and keeps them out of the seed', async () => {
    const deleted: any[] = [];
    const strapi = {
      documents: () => ({
        findFirst: async ({ filters }: any) => (filters.slug === 'bezoplatni-pakety-ryzyk-pdv' ? null : { documentId: filters.slug }),
        delete: async (a: any) => { deleted.push(a); },
      }),
    };
    expect(await removeArticles2018(strapi as any)).toEqual(['posts removed: 2']);
    expect(deleted).toEqual([
      { documentId: 'torhova-marka-nerezydenta-podatkovi-ryzyky', locale: '*' },
      { documentId: 'optova-torhivlia-pyvom-filiieiu', locale: '*' },
    ]);
    for (const slug of REMOVED_ARTICLES) expect(legacy.legacyArticles.map((a) => a.slug)).not.toContain(slug);
  });
});
