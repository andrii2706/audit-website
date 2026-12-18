/** Text changes of the client's brief (27.11.2026): audit first, the brief complete and word for word, no biographies. */
import * as structure from '../structure';
import { seoFor } from '../seo';
import { allServices } from '../services-order';
import * as legacy from '../legacy';
import { CONTENT, LOCALES, SVC, TEAM, HOME, CAT, ABOUT, CAREER, GLOBAL, ARTICLE, save, type Strapi } from './shared';

/**
 * Client's changes of 27.11.2026: audit first. Accounting service removed; «Передпродажний аудит» and
 * «Підготовка до е-аудиту (SAF-T UA)» added; home tiles 03 = Дія Сіті, 05 = Надання впевненості, 07 = Передпродажний
 * аудит (audit only; removed 09.12.2026, folded into due diligence); «Надання впевненості» word for word from the brief (p. 3); no biography for Natalia Tsupryk;
 * search titles for the audit services; home services heading «Аудиторські послуги».
 */
export async function auditFocus(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];

  // 1. «Бухгалтерське обслуговування» is no longer offered.
  const accounting = await strapi.documents(SVC).findFirst({ filters: { slug: 'bukhhalterske-obsluhovuvannia' } } as any);
  if (accounting) {
    await strapi.documents(SVC).delete({ documentId: accounting.documentId, locale: '*' } as any);
    notes.push('removed «Бухгалтерське обслуговування»');
  }

  // 2. Two new audit services.
  const list = allServices();
  const audit = await strapi.documents(CAT).findFirst({ filters: { slug: 'audyt' } } as any);
  // A service the seed no longer has (peredprodazhnyi-audyt, removed 09.12.2026) is not created any more.
  for (const slug of ['peredprodazhnyi-audyt', 'pidhotovka-do-e-audytu'].filter((x) => list.some((s) => s.slug === x))) {
    if (await strapi.documents(SVC).findFirst({ filters: { slug } } as any)) continue;
    const s = list.find((x) => x.slug === slug)!;
    let documentId = '';
    for (const locale of LOCALES) {
      const tr = CONTENT[locale].services[slug];
      const data: any = {
        title: tr.title,
        slug,
        excerpt: tr.excerpt,
        description: tr.body ?? [structure.p(tr.excerpt)],
        category: audit?.documentId ?? null,
        steps: s.steps ? CONTENT[locale].steps.map(({ title, text }) => ({ title, text })) : [],
        homeFeatured: !!s.homeOrder,
        homeOrder: s.homeOrder ?? 0,
        order: list.indexOf(s) + 1,
        seo: seoFor(locale, slug),
      };
      if (!documentId) {
        const doc = await strapi.documents(SVC).create({ locale, data, status: 'published' } as any);
        documentId = doc.documentId;
      } else {
        await strapi.documents(SVC).update({ documentId, locale, data, status: 'published' } as any);
      }
    }
    notes.push(`added «${CONTENT.uk.services[slug].title}»`);
  }

  // 3. Order of the services and the home tiles (fields shared by all languages, drafts included).
  await applyServiceOrder(strapi);
  notes.push('services and home tiles reordered');

  // 4. «Надання впевненості» as in the brief, and 5. search titles of the audit services.
  for (const locale of LOCALES) {
    const tr = CONTENT[locale].services['nadannia-vpevnenosti'];
    const doc = await strapi.documents(SVC).findFirst({ filters: { slug: 'nadannia-vpevnenosti' }, locale } as any);
    if (doc) {
      await save(strapi, SVC, doc.documentId, locale, {
        excerpt: tr.excerpt,
        deliverables: (tr.deliverables ?? []).map((text) => ({ text })),
        description: tr.body ?? [],
      });
    }
    for (const s of list.filter((x) => x.cat === 'audit')) {
      const seo = seoFor(locale, s.slug);
      if (!seo) continue;
      const d = await strapi.documents(SVC).findFirst({ filters: { slug: s.slug }, locale, populate: ['seo'] } as any);
      if (!d || d.seo?.metaTitle) continue; // keep a title an editor wrote
      const { id: _id, ...rest } = (d.seo ?? {}) as Record<string, unknown>;
      await save(strapi, SVC, d.documentId, locale, { seo: { ...rest, ...seo } });
    }
  }
  notes.push('«Надання впевненості» from the brief, search titles of the audit services');

  // 6. No biography for Natalia Tsupryk.
  for (const [locale, name] of [['uk', 'Цуприк'], ['en', 'Tsupryk']] as const) {
    const people = await strapi.documents(TEAM).findMany({ filters: { name: { $containsi: name } }, locale } as any);
    for (const m of people) if (m.bio) await save(strapi, TEAM, m.documentId, locale, { bio: null });
  }
  notes.push('Tsupryk: biography removed');

  // 7. Home services heading, unless an editor already changed it.
  const oldTitles: Record<string, string> = { uk: 'Аудит, консалтинг і правова підтримка', en: 'Audit, consulting and legal support' };
  for (const locale of LOCALES) {
    const home = await strapi.documents(HOME).findFirst({ locale } as any);
    if (home && (!home.servicesTitle || home.servicesTitle === oldTitles[locale])) {
      await save(strapi, HOME, home.documentId, locale, { servicesTitle: CONTENT[locale].homepage.servicesTitle });
    }
  }
  return notes;
}

/** Old texts the seed had before the brief was carried over word for word; only these are replaced. */
const OLD_CONSULTING_INTRO: Record<string, string> = {
  uk: 'Стратегічні рішення для складних фінансових та податкових завдань: допомагаємо приймати правильні управлінські рішення й мінімізувати ризики.',
  en: 'Strategic solutions for complex financial and tax challenges: we help you make the right management decisions and minimise risks.',
};

/**
 * The rest of the client's brief (27.11.2026): «Чому обирають нас?» on the home page also lists «15+ років досвіду»
 * and «Оптимальна вартість»; the consulting category gets the brief's own introduction. Items an editor already has
 * are not added twice, an intro an editor changed is kept.
 */
export async function briefComplete(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  for (const locale of LOCALES) {
    const seed = CONTENT[locale].homepage.reasons;
    const first = seed[0];
    const optimal = seed.find((r) => /^(Оптимальна вартість|Optimal cost)$/.test(r.title))!;
    const home = await strapi.documents(HOME).findFirst({ locale, populate: { reasons: true } } as any);
    if (home) {
      const reasons: { title: string; text: string }[] = (home.reasons ?? []).map((r: any) => ({ title: r.title, text: r.text }));
      const has = (t: string) => reasons.some((r) => r.title?.trim() === t);
      const next = [...reasons];
      if (!has(first.title)) next.unshift({ title: first.title, text: first.text ?? '' });
      // After the last reason from the brief, before the one carried over from the old site (English).
      if (!has(optimal.title)) {
        const old = next.findIndex((r) => /англійськ|English/i.test(r.title));
        next.splice(old === -1 ? next.length : old, 0, { title: optimal.title, text: optimal.text ?? '' });
      }
      if (next.length !== reasons.length) {
        await save(strapi, HOME, home.documentId, locale, { reasons: next });
        notes.push(`${locale}: «Чому нас обирають» +${next.length - reasons.length}`);
      }
    }
    const cat = await strapi.documents(CAT).findFirst({ filters: { slug: 'konsaltynh' }, locale } as any);
    if (cat && (!cat.intro || cat.intro === OLD_CONSULTING_INTRO[locale])) {
      await save(strapi, CAT, cat.documentId, locale, { intro: CONTENT[locale].categories.consulting.intro });
      notes.push(`${locale}: consulting intro from the brief`);
    }
  }
  return notes;
}

/**
 * Client, 27.11.2026: no biographies on the site for anyone (the cards keep name, role, credentials and, until 18.12.2026, experience).
 * Since 08.12.2026 the «Біографія» field is gone from the schema altogether, so on a database that hasn't run this
 * yet it finds nothing to clear.
 */
export async function noBiographies(strapi: Strapi): Promise<string[]> {
  let n = 0;
  for (const locale of LOCALES) {
    const people = await strapi.documents(TEAM).findMany({ locale, limit: 200 } as any);
    for (const m of people) {
      if (!m.bio) continue;
      await save(strapi, TEAM, m.documentId, locale, { bio: null });
      n++;
    }
  }
  return [`biographies removed: ${n}`];
}

/**
 * Client, 27.11.2026: «всі тексти мають бути дослівно перенесені в сайт». The brief's texts are now in the seed word
 * for word; this writes them into databases seeded earlier (a shortened version is replaced). It touches only the
 * fields that come from the brief: services (title, excerpt, list and its heading, description), category intros, the
 * home page's hero text, numbers, «why us», industries, team heading and request text, the About and Career pages,
 * the working hours and the three blog titles. Other fields, uploads and the leads stay as they are.
 */
export async function briefVerbatim(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  const items = (xs: { title: string; text?: string }[]) => xs.map(({ title, text }) => ({ title, text: text ?? null }));
  const bullets = (xs: string[]) => xs.map((text) => ({ text }));
  const one = (uid: string, locale: string, filters?: object) => strapi.documents(uid as any).findFirst({ locale, ...(filters ? { filters } : {}) } as any);
  for (const locale of LOCALES) {
    const t = CONTENT[locale];
    const L = legacy.LEGACY[locale];
    let n = 0;
    for (const [slug, tr] of Object.entries(t.services)) {
      const doc = await one(SVC, locale, { slug });
      if (!doc) continue;
      await save(strapi, SVC, doc.documentId, locale, {
        title: tr.title,
        excerpt: tr.excerpt,
        pageTitle: tr.pageTitle ?? null,
        deliverablesTitle: tr.deliverablesTitle ?? null,
        deliverables: bullets(tr.deliverables ?? []),
        description: [...(tr.body ?? [structure.p(tr.excerpt)]), ...(L.serviceExtras[slug] ?? [])],
      });
      n++;
    }
    for (const c of structure.categories) {
      const doc = await one(CAT, locale, { slug: c.slug });
      if (doc) await save(strapi, CAT, doc.documentId, locale, { intro: t.categories[c.key].intro });
    }
    const h = t.homepage;
    const home = await one(HOME, locale);
    if (home) {
      await save(strapi, HOME, home.documentId, locale, {
        heroSubtitle: h.heroSubtitle,
        stats: h.stats.map(({ value, label }) => ({ value, label })),
        statsText: h.statsText ?? null,
        whyTitle: h.whyTitle,
        whyText: h.whyText ?? null,
        reasons: items([...h.reasons, L.homeReason]),
        industries: bullets(h.industries),
        teamTitle: h.teamTitle,
        teamSubtitle: h.teamSubtitle,
        estimateText: h.estimateText,
      });
    }
    const ab = t.about;
    const about = await one(ABOUT, locale);
    if (about) {
      await save(strapi, ABOUT, about.documentId, locale, {
        intro: [...ab.intro, ...L.introExtra],
        reasons: items(ab.reasons),
        mission: ab.mission,
        values: items(ab.values),
        principlesIntro: ab.principlesIntro,
        principles: items(ab.principles),
        history: ab.history,
        requests: bullets(ab.requests),
        registry: ab.registry,
        quality: ab.quality,
      });
    }
    const cr = t.career;
    const career = await one(CAREER, locale);
    if (career) await save(strapi, CAREER, career.documentId, locale, { heroIntro: cr.heroIntro, about: cr.about, faqs: items(cr.faqs) });
    const global = await one(GLOBAL, locale);
    if (global) await save(strapi, GLOBAL, global.documentId, locale, { workingHours: t.global.workingHours, workingHoursNote: t.global.workingHoursNote });
    for (const a of structure.articles) {
      const doc = await one(ARTICLE, locale, { slug: a.slug });
      if (doc) await save(strapi, ARTICLE, doc.documentId, locale, { title: t.articles[a.slug].title });
    }
    notes.push(`${locale}: ${n} services, categories, home, about, career, hours, blog titles`);
  }
  return notes;
}

/** The service «Обов’язковий аудит для НКЦПФР» as it was shipped, both languages. */
const CAPITAL_MARKETS = {
  slug: 'audyt-dlia-nktspfr',
  old: { uk: 'Обов’язковий аудит для НКЦПФР', en: 'Statutory Audit for the National Securities and Stock Market Commission' },
  oldSeo: { en: 'Statutory audit for the NSSMC' },
};

/**
 * Client, 09.12.2026: audit service 13 «аудит для НКЦПФР» becomes «Аудит для ринку капіталів та фінансові послуги»
 * (the address stays). Only the shipped title and search title are replaced, never an editor's own.
 */
export async function capitalMarketsTitle(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  for (const locale of LOCALES) {
    const d = await strapi.documents(SVC).findFirst({ filters: { slug: CAPITAL_MARKETS.slug }, locale, populate: ['seo'] } as any);
    if (!d) continue;
    const data: Record<string, unknown> = {};
    if (d.title === CAPITAL_MARKETS.old[locale]) data.title = legacy.LEGACY[locale].newServices[CAPITAL_MARKETS.slug].title;
    const oldSeo = (CAPITAL_MARKETS.oldSeo as Record<string, string>)[locale];
    if (oldSeo && d.seo?.metaTitle === oldSeo) {
      const { id: _id, ...rest } = d.seo as Record<string, unknown>;
      data.seo = { ...rest, ...seoFor(locale, CAPITAL_MARKETS.slug) };
    }
    if (!Object.keys(data).length) continue;
    await save(strapi, SVC, d.documentId, locale, data);
    notes.push(`${locale}: ${Object.keys(data).join(', ')}`);
  }
  return notes.length ? notes : ['nothing to change'];
}

/** Client, 09.12.2026: «Галузі, з якими ми працюємо» instead of «в яких», unless an editor changed the heading. */
export async function industriesWithWhom(strapi: Strapi): Promise<string[]> {
  const home = await strapi.documents(HOME).findFirst({ locale: 'uk' } as any);
  if (!home || home.industriesTitle !== 'Галузі, в яких ми працюємо') return ['kept the heading'];
  await save(strapi, HOME, home.documentId, 'uk', { industriesTitle: CONTENT.uk.homepage.industriesTitle });
  return ['heading changed'];
}

/** The 95 % lines as shipped, replaced by «продовжують співпрацю» (client, 09.12.2026). */
const COOPERATION = {
  uk: { label: 'задоволених клієнтів повертається', text: 'задоволені клієнти, 95% яких повертається.' },
  en: { label: 'of satisfied clients come back', text: 'satisfied clients, 95% of whom come back.' },
} as const;

/**
 * Client, 09.12.2026: «Там де про 95 відсотків … продовжують співпрацю». Rewrites the home stat label and the sentence in
 * the text under the numbers where they still hold the shipped wording.
 */
export async function statsCooperation(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  for (const locale of LOCALES) {
    const home = await strapi.documents(HOME).findFirst({ locale, populate: ['stats'] } as any);
    if (!home) continue;
    const old = COOPERATION[locale];
    const fresh = CONTENT[locale].homepage;
    const freshLabel = fresh.stats.find((s) => s.value === '95%')!.label;
    const freshSentence = (fresh.statsText ?? '').split('\n\n').find((p) => p.includes('95%'))!;
    const data: Record<string, unknown> = {};
    const stats = (home.stats ?? []) as { id?: number; value: string; label: string }[];
    if (stats.some((s) => s.label === old.label)) {
      data.stats = stats.map(({ id: _id, ...s }) => (s.label === old.label ? { ...s, label: freshLabel } : s));
    }
    if (typeof home.statsText === 'string' && home.statsText.includes(old.text)) {
      data.statsText = home.statsText.replace(/[^\n]*95%[^\n]*/, freshSentence);
    }
    if (!Object.keys(data).length) continue;
    await save(strapi, HOME, home.documentId, locale, data);
    notes.push(`${locale}: ${Object.keys(data).join(', ')}`);
  }
  return notes.length ? notes : ['kept the editors’ wording'];
}

/** The tax-consulting list item the client dropped on 09.12.2026, and its replacement (the seed's text). */
const HR_RECORDS_AUDIT = {
  slug: 'podatkovyi-konsaltynh',
  old: {
    uk: 'Питань трансферного ціноутворення (консультації щодо складання звіту та обгрунтування методу);',
    en: 'Transfer price formation issues (consultancy concerning report writing and method justification);',
  },
  fresh: { uk: 'Аудит кадрового обліку;', en: 'HR records audit;' },
} as const;

type BlockNode = { type: string; text?: string; children?: BlockNode[] };

/** Copies the blocks with every text node equal to `from` replaced by `to`. */
function replaceText(nodes: BlockNode[], from: string, to: string): BlockNode[] {
  return nodes.map((n) => ({
    ...n,
    ...(n.text === from ? { text: to } : {}),
    ...(n.children ? { children: replaceText(n.children, from, to) } : {}),
  }));
}

/**
 * Client, 09.12.2026: «серед послуг заберемо трансферне ціноутворення і додамо аудит кадрового обліку». In the
 * «Практичний податковий консалтинг» list the transfer-pricing item becomes «Аудит кадрового обліку», where the
 * shipped item is still there.
 */
export async function hrRecordsAudit(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  for (const locale of LOCALES) {
    const d = await strapi.documents(SVC).findFirst({ filters: { slug: HR_RECORDS_AUDIT.slug }, locale } as any);
    const description = (d?.description ?? []) as BlockNode[];
    const old = HR_RECORDS_AUDIT.old[locale];
    if (!d || !JSON.stringify(description).includes(JSON.stringify(old))) continue;
    await save(strapi, SVC, d.documentId, locale, { description: replaceText(description, old, HR_RECORDS_AUDIT.fresh[locale]) });
    notes.push(`${locale}: list item replaced`);
  }
  return notes.length ? notes : ['nothing to change'];
}

/**
 * The home stat labels shipped before, per position; any of them is replaced by the seed's current stat (value and
 * label). Client, 09.12.2026: first «1000+ виконаних завдань», then the final wording «1000+ — успішних проєктів з
 * аудиту та надання впевненості», «15+ — років досвіду …», «у 12+ — ключових галузях економіки», «95% — клієнтів
 * повертаються та продовжують співпрацю».
 */
const SHIPPED_STAT_LABELS: Record<(typeof LOCALES)[number], string[][]> = {
  uk: [
    ['задоволених клієнтів з аудиту та надання впевненості', 'виконаних завдань'],
    ['років на ринку аудиторських послуг'],
    ['галузей економіки в яких ми є експертами'],
    ['задоволених клієнтів повертається', 'задоволених клієнтів продовжують співпрацю'],
  ],
  en: [
    ['satisfied audit and assurance clients', 'completed engagements'],
    ['years in the audit market'],
    ['industries we are experts in'],
    ['of satisfied clients come back', 'of satisfied clients continue working with us'],
  ],
};

/** Rewrites every home stat that still holds a shipped label; an editor's own stat stays. */
export async function statsWording(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  for (const locale of LOCALES) {
    const home = await strapi.documents(HOME).findFirst({ locale, populate: ['stats'] } as any);
    const stats = (home?.stats ?? []) as { id?: number; value: string; label: string }[];
    const fresh = CONTENT[locale].homepage.stats;
    let changed = 0;
    const next = stats.map(({ id: _id, ...st }) => {
      const at = SHIPPED_STAT_LABELS[locale].findIndex((labels) => labels.includes(st.label));
      if (at < 0 || !fresh[at]) return st;
      changed++;
      return { ...st, value: fresh[at].value, label: fresh[at].label };
    });
    if (!home || !changed) continue;
    await save(strapi, HOME, home.documentId, locale, { stats: next });
    notes.push(`${locale}: ${changed} stats`);
  }
  return notes.length ? notes : ['kept the editors’ wording'];
}

/** Writes the shipped order of the services and of the home tiles (fields shared by all languages, drafts included). */
async function applyServiceOrder(strapi: Strapi) {
  for (const [i, s] of allServices().entries()) {
    await strapi.db.query(SVC).updateMany({ where: { slug: s.slug }, data: { order: i + 1, homeOrder: s.homeOrder ?? 0, homeFeatured: !!s.homeOrder } });
  }
}

/** Client, 09.12.2026: the Дія Сіті report check right after the statutory audit, on the services page and the home tiles. */
export async function diiaCitySecond(strapi: Strapi): Promise<string[]> {
  await applyServiceOrder(strapi);
  return ['services and home tiles reordered: Дія Сіті second'];
}

/** The «Ми готові допомогти» items about transfer pricing the client dropped on 09.12.2026. */
const TRANSFER_PRICING_ITEMS = new Set([
  'підготовка документації з трансферного ціноутворення',
  'підготовка обґрунтувань, вибір методу, консультування по контрольованих операціях',
  'preparation of justifications, method selection, counseling on controlled operations',
]);

type ListNode = { type: string; text?: string; children?: ListNode[] };
const itemText = (item: ListNode) => (item.children ?? []).map((c) => c.text ?? '').join('');

/**
 * Client, 09.12.2026: «Про компанію / Ми готові допомогти — забрати про послуги з трансферного ціноутворення,
 * підготовки обґрунтування щодо контрольованих операцій». Drops those list items from the About intro.
 */
export async function aboutNoTransferPricing(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  for (const locale of LOCALES) {
    const about = await strapi.documents(ABOUT).findFirst({ locale } as any);
    const intro = (about?.intro ?? []) as ListNode[];
    let removed = 0;
    const next = intro.map((b) => {
      if (b.type !== 'list' || !b.children) return b;
      const kept = b.children.filter((item) => !TRANSFER_PRICING_ITEMS.has(itemText(item)));
      removed += b.children.length - kept.length;
      return { ...b, children: kept };
    });
    if (!about || !removed) continue;
    await save(strapi, ABOUT, about.documentId, locale, { intro: next });
    notes.push(`${locale}: ${removed} items removed`);
  }
  return notes.length ? notes : ['nothing to remove'];
}

/** The old site's «Публікації» of 2018, removed from the blog at the client's request (09.12.2026). */
export const REMOVED_ARTICLES = ['torhova-marka-nerezydenta-podatkovi-ryzyky', 'bezoplatni-pakety-ryzyk-pdv', 'optova-torhivlia-pyvom-filiieiu'];

/** Client, 09.12.2026: «У блозі забрати блоки з 2018 року». Deletes those posts in every language. */
export async function removeArticles2018(strapi: Strapi): Promise<string[]> {
  const removed: string[] = [];
  for (const slug of REMOVED_ARTICLES) {
    const doc = await strapi.documents(ARTICLE).findFirst({ filters: { slug } } as any);
    if (!doc) continue;
    await strapi.documents(ARTICLE).delete({ documentId: doc.documentId, locale: '*' } as any);
    removed.push(slug);
  }
  return [removed.length ? `posts removed: ${removed.length}` : 'nothing to remove'];
}
