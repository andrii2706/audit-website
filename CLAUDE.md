# CLAUDE.md

Guidance for Claude Code (and any other coding agent) working in this repository.

## What this is

Marketing website for **ТОВ АКФ «Бізнес Партнери» / Business Partners** (bp-audit.com.ua), an audit and consulting firm in Lviv, Ukraine. Monorepo with two independent Node apps:

| Dir    | App                                  | Port | Role                                     |
| ------ | ------------------------------------ | ---- | ---------------------------------------- |
| `cms/` | Strapi 5 (TypeScript)                | 1337 | Headless CMS: content + leads, admin UI  |
| `web/` | Next.js 16 App Router, React 19, TS  | 3000 | Public site, reads Strapi REST API       |

Languages: **uk** (default) and **en**. Every page lives under `/{locale}/…`. Unknown browser languages are redirected to `en`, ru/be to `uk`.

Human-facing docs: `README.md`, `docs/ARCHITECTURE.md`, `docs/DEPLOYMENT.md`, `docs/CONTENT-EDITING.md`, `docs/TROUBLESHOOTING.md`.

## Requirements

- **Node.js 22.19+** (`.nvmrc` = 22.22.0) or 24.x. Strapi's `undici@8` needs ≥ 22.19; odd versions (23, 25) have no `better-sqlite3` binaries. `cms/scripts/check-node.mjs` / `web/scripts/check-node.mjs` runs before dev/build and fails fast.
- npm (lockfiles are committed: use `npm ci` in CI).

## Commands

```bash
# One-time: generate cms/.env + web/.env.local with random secrets
node scripts/setup.mjs

# CMS
cd cms && npm install
npm run dev          # http://localhost:1337/admin (auto-seeds an empty DB in uk + en)
npm run reseed       # dev: wipe and re-create all site content from the seed (leads stay)
npm run build && npm run start

# Web
cd web && npm install      # STRAPI_WEB_TOKEN is filled by the CMS on first start (dev)
npm run dev          # http://localhost:3000
npm run typecheck && npm run lint
npm test             # vitest unit tests (also `npm test` in cms/)
npm run build && npm start   # standalone server via scripts/start-standalone.mjs
```

Always run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` in `web/` (and `npm test` in `cms/`) after changes. The build needs Strapi running to prerender pages (without it, pages render empty and are revalidated later).

## Next.js 16 specifics — read before writing code

This is **Next.js 16**; APIs differ from older versions you may know. Bundled docs are in `web/node_modules/next/dist/docs/` — check them when unsure.

- `params` / `searchParams` are **Promises**: `const { locale } = await params;`
- Middleware is called **`proxy.ts`** (`web/src/proxy.ts`): redirects locale-less URLs using the `NEXT_LOCALE` cookie, then `Accept-Language`.
- `revalidateTag(tag, { expire: 0 })` takes a second argument.
- `app/[locale]/layout.tsx` is the **root layout**; the home page is `app/[locale]/(home)/page.tsx` (route group, URL unchanged) (renders `<html lang>`); there is no `app/layout.tsx`.
- `turbopack.root` and `outputFileTracingRoot` are pinned to `web/` in `next.config.ts`: otherwise a stray `package-lock.json` higher up (e.g. in the Windows user folder) becomes the inferred root, the dev server watches `cms/` too and reloads the open pages on every Strapi database write.
- `output: 'standalone'`; `agentRules: false` in `next.config.ts` stops Next from generating `AGENTS.md` — this file replaces it. Do not re-create AGENTS.md.

## Conventions

### Styling — Tailwind CSS v4
- Tokens live in `web/src/app/globals.css` under `@theme` (`bg-accent`, `text-muted`, `border-line`, `rounded-card`, breakpoints `xs` = 400px and `3xl`). No `tailwind.config.js`.
- Tailwind class recipes left in `web/src/components/ui.ts`: `btn.*` and `iconBtn` (the mobile menu). The public pages are styled by concept.css; the other old recipes (`chip`, `cardHover`, `container`, `badge`…) were removed with the old components (08.12, refactor).
- **Every clickable element must have `cursor-pointer`** (links, buttons, summary, select, role=tab…). Base CSS also enforces it, but add the class explicitly in new components.
- Mobile-first. Check widths 320, 375, 768, 1024, 1280, 1920: no horizontal scroll, tap targets ≥ 44px.
- Don't combine `hidden sm:inline-flex` with a recipe that already sets `inline-flex` — use `max-sm:hidden` instead.
- Never stack two utilities for the same property on one element (`h-11` + `h-auto`, `whitespace-nowrap` + `whitespace-normal`): Tailwind v4 gives no ordering guarantee. Write a standalone recipe instead.
- Language switcher: custom dropdown of `<Link hrefLang>` items (desktop) and `LanguageChips` (mobile menu); no native `<select>` (its list can't be styled on Windows).
- `<html>` and `<body>` carry `suppressHydrationWarning` because browser extensions (Grammarly etc.) inject attributes there.
- Headings get `break-words hyphens-auto`: long Ukrainian words (e.g. «Висококваліфікована») overflow 320px screens otherwise.
- Ancestors with `backdrop-filter`/`transform` trap `position: fixed` — render overlays through `createPortal(…, document.body)` (see `MobileMenu.tsx`).

### Editorial design (fintexinc.com-style concept)
- The public pages use the editorial design of the concept mockup: `web/src/app/concept.css` (plain CSS inside Tailwind's `components` layer, imported in the root layout after `globals.css`) + components in `web/src/components/concept/` (`SiteHeader`, `SiteFooter`, `HomeHero`, `Story`, `WhyReasons`, `ScrollWords`, `Glyph`, `ConceptForm`, `ContactSection`, `ArticleView`, `parts.tsx`: `Label`, `PageHead`, `SvcCard`, `PostCard`, `PersonCard`, `FaqList`, `MapCard`, `Prose`).
- Class names that Tailwind also generates are renamed in concept.css: `sblock`, `ulink`, `c-mt` / `c-mt-s` / `c-mt-lg`, `fine`, `c-right`, `c-center`. Don't add a concept class with a Tailwind utility's name.
- **Brand colours (client 07.12.2026), palette B only:** accent text, links and the light-blue buttons/badges are `#14c0dc` in both themes, the dark theme is dark navy `#0d0d3e` (cards `#15154f`, footer/dark blocks `#08082a`, main button cyan with navy text). They live in `components/concept/brand-colors.css` (imported by `ThemeToggle.tsx`, selectors `:root:not([data-palette="c"]):not([data-palette="o"])` beat concept.css and theme-dark.css), not in concept.css. `#14c0dc` never carries white: the cyan fills (`.svc-all`, ticks, the form's done mark, done stepper dots) get navy (`--brand-navy`).
- **One palette (07.12.2026):** B (`:root`, `<html data-palette="b">` fixed in the root layout) with the brand colours of `brand-colors.css`. The demo palette switcher (`PaletteSwitcher`) and the palettes C and O (`palette-original.css`) were removed at the client's request; `NEXT_PUBLIC_PALETTE` / `NEXT_PUBLIC_PALETTE_SWITCHER` no longer do anything. Leftover `[data-palette="c"|"o"]` rules in concept.css / theme-dark.css are dead. The Tailwind colour tokens in `globals.css` point at the palette variables (`--color-ink: var(--ink)`…), so utilities follow it. New colours: add a variable to `:root` and the dark theme.
- **Light / dark theme:** `<html data-theme="light|dark">`. `ThemeBoot` (first in `<body>` of the root layout) runs an inline script before the first paint: the browser / device setting (`prefers-color-scheme`), which it keeps following while the page is open; a click on the toggle overrides it only while that setting stays the same (client 08.12.2026: «тема не трекає … браузера» — a choice used to pin the theme forever): localStorage `bp-theme` = `<chosen>@<browser theme then>` (`dark@light`), dropped as soon as the browser theme differs (now or on the next visit); choosing the browser's own theme stores nothing; old values without `@` are dropped. A language switch remounts `<html>` (another instance of the root layout) and React drops `data-theme`, so `ThemeBoot` re-applies the theme in a layout effect on mount (04.12), like `PaletteBoot` does for `data-palette`. `ThemeToggle` (moon / sun button at the start of the header's `.bar-end`, also on phones) switches and remembers it as above. Dark colours of all three palettes and the dark-only overrides live in `components/concept/theme-dark.css` (imported by `ThemeToggle.tsx`): in the dark theme `--ink` is the light text colour, so blocks that used `--ink` as a dark background (footer, «why us», map card, dark cards, the wide deliverable card) use `--surface-dark` / `--surface-wide`, hover cards `--surface-raise`, white-on-colour fills `--fill`, the main button `--on-cta`; pressed controls turn light-on-dark. A new component that puts `--ink` behind text needs a dark-theme rule there. Tailwind `bg-ink` in older components = dark surface (rule outside the layer).
- **Motion:** GSAP + ScrollTrigger from npm (`components/concept/gsap.ts`, registered once; no CDN, CSP unchanged), **loaded lazily** (08.12, refactor: ~59 KB gz off the first load): components never import `gsap.ts` statically, they call `useScrollScene(ref, ({ gsap, ScrollTrigger }) => …)` from `concept/scroll-scene.ts`, which imports it after hydration and runs the setup inside `gsap.context` (reverted on unmount). Media queries `MOTION` / `PIN` and the window events `THEME_EVENT` / `JUMP_EVENT` live in `concept/events.ts`. The pinned scenes (the hero and `Story` — the process steps on the home page) run under `PIN` = any width with a window ≥ 500px tall and motion allowed; otherwise the same markup flows normally. `Story` pins only when the whole block fits under the header. The hero picture (as on fintexinc.com — client 07.12.2026 «з крапочки … відос збільшується до великого»: at rest a 16px dot 40px under the heading (`DOT`/`DOT_GAP`), which opens to the whole screen while the hero is pinned; the window **reveals** the full-size picture (it is not zoomed). The window grows with **transforms only** (`.hero--scene`, set by `HomeHero`: the box translated + scaled, the video/canvas/shade counter-scaled by 1/scale); never animate `clip-path` on it again — that repainted the 1080p video every frame and stuttered. Before hydration `hero-media.css` draws the same dot in the flow (hero one screen tall); short windows and reduced motion get a square rounded card. The video plays as a dot too (IntersectionObserver threshold 0); when the browser refuses to autoplay it, it starts on the first scroll/tap/key, and on `canplay`) is the video uploaded in Strapi (Homepage `heroVideo`, not localized; CSP `media-src` allows the CMS origins; the shipped default `cms/seed-assets/hero-signing.mp4` (Pexels licence) is attached by `2026-11-27-hero-video` when the field is empty; the client's choice of 07.12.2026, an open-pit mine (Pexels 8382429, `MINING_VIDEO`), replaces it via `2026-12-07-hero-mining` (only when the field still holds the shipped signing video)) or, without one, a canvas globe (`globe.ts`, colours from `--cv-*`); either plays only while visible.
- Rich text in the editorial pages: `<Prose content={…} />` (renders `Blocks` with `bare`, styled by `.prose`).
- Forms: `ConceptForm` (compact: name + one "phone or e-mail" field; full (`estimate`, home `#contact`, service pages, `/request`): service area, **client type** (`clientType` = legal / individual, replaced the revenue question on 27.11.2026; `revenue` stays in the Lead schema for old leads), an optional short question (`comment`), phone and/or e-mail, where to answer; three steps on phones). Everything goes to the same `submitLead` action and `lib/lead.ts` validation. Form texts missing from a dictionary fall back to built-in uk/en texts in the component.
- Request block (`ContactSection`, home `#contact`, audiences): `CtaArt` draws concentric arcs in the empty lower-left corner (design 27.11, variant C; `cta-art.css`, from 1024px, accent colour in the light theme, lime in the dark one).
- Service pages: «what you get» items written as «Title: text» become cards (`lib/deliverables.ts` + `DeliverableCards.tsx`), otherwise a bullet list. The list heading is the service's `deliverablesTitle` (the brief's own, e.g. «Професійно проводимо:»), else the dictionary's; the page H1 is `pageTitle` when set (the TZ names «Узгоджені процедури» in lists and «Узгоджені аудиторські процедури» on the page), else `title`.
- Home «Аудиторські послуги»: back to the **tile grid** (`.svc-grid`, 7 home picks `featured.slice(0, 7)` + the «Усі послуги (N)» tile) — client 07.12.2026 (evening): «зроби таким як були в попередніх версіях … відповідні фото … чіткі». `SvcCard` takes an optional `photo` (the service's Strapi `cover`, «Обкладинка»; also on the services page since 08.12, where the excerpt turns white too): the photo fills the tile under a navy shade, texts white in both themes (`concept/svc-photo.css`); without one, the glyph as before. The photos are free Pexels photos chosen per service (`cms/seed-assets/services/<slug>.jpg`, ids in `seed-assets/README-assets.md`, max 1600 px), attached by `2026-12-07-service-photos` (empty covers) and `2026-12-07-service-photos-stock` (also swaps a cover still holding the previously shipped file of the same name — the ONUR pictures used for a few hours — but never an editor's own); the consulting and legal services got theirs on 08.12.2026 (`2026-12-08-service-photos-rest`, same function as the first, empty covers only), so all 30 services have a photo. On the services page (`.svc-row`) the excerpt is shown whole (no 3-line clamp, client «поправ текст») over a shade that turns dark from the middle down.
- Home **«Галузі, в яких ми працюємо»**: a photo slider, `concept/ServiceCarousel.tsx` + `service-carousel.css` (client 07.12.2026: «фотки для галузей … як степер», replaced the numbered tags). Library: **Embla Carousel** (`embla-carousel-react` + `embla-carousel-autoplay`, pinned 8.6.0, no CSS of its own, no CDN). One slide per `homepage.industries` row: its photo (`shared.bullet` has an optional `image`, used only there; ONUR Group photos with their permission in `cms/seed-assets/industries`, put onto the rows by `2026-12-07-industry-photos` — `INDUSTRY_PHOTOS`, by the uk text, en by position; IT, health care and securities have none yet → navy panel with a glyph), number, title; not links (`.scar-static`, no button). ~2.2 slides on desktop (4:3), 1 + peek on phones (4:5); looping; drag/swipe, prev–next, one dot per slide; **autoplay** every `SLIDE_MS` (5 s) only while on screen, held while the mouse is anywhere on the block or keyboard focus is in it, no pause button (client: «видали»), off under reduced motion; the component, not the plugin, decides when it runs and re-applies that on Embla `reInit` (a resize re-creates the plugin stopped); slide spacing is `padding-left` on slides, not flex `gap` (with `loop`, a gap made the wrapped slide overlap its neighbour). The component still supports link slides with a «Детальніше» button (a `slug`), as the services had for a day. `role=region` + `aria-roledescription=carousel`, slides `role=group`.
- Home page: `statsText` (under the numbers) and `whyText` are plain text, a blank line between paragraphs (`concept/TextParas.tsx` → `paragraphs()`). «Why us» is `concept/WhyReasons.tsx` (design 29.11, accordion): left column (static, scrolls with the page — not sticky, 02.12) = `whyTitle` (h2), the `whyText` paragraphs, its last paragraph as the lead to the list; right = reasons as native `<details name>` (one open at a time, first open; a reason without text is a plain row; an invisible twin — all rows closed + the longest text — fixes the height, so opening a row never resizes the block, 02.12). Below 1024px the reasons are a timeline with every text visible (`.why-tl`, phone design 29.11 variant E); both markups are rendered, CSS shows one. Always dark (`.why-in`), styles in `why-reasons.css`.
- **Client texts are the TZ, word for word, typos included** (`cms/src/seed/content/uk.ts`; the content update `2026-11-27-brief-verbatim` writes them into existing databases). Only list items get a capital first letter. Don't "fix" wording without the client.
- The previous UI components (`Header`, `Footer`, `sections.tsx`, `bits.tsx`, `LeadForm`, `MapEmbed`, `AudienceTabs`, `MobileActionBar`, `NavLinks`, `ScrollHeader`) were deleted on 08.12 (refactor; no page used them). `JsonLd` moved from `bits.tsx` to `components/JsonLd.tsx`. Check for dead code with `npx knip` (false positives: daisyui/tailwindcss are used from CSS, `proxy.ts` `config`, the Pages-demo scripts).

### Motion & loading states
- **Curves:** use the tokens in `globals.css` (`--ease-out-expo` everywhere, `--ease-spring` for pops). Tailwind: `ease-(--ease-out-expo)`.
- **Tailwind v4 gotcha:** `translate-*`, `scale-*` and `rotate-*` set the CSS properties `translate` / `scale` / `rotate`, *not* `transform`. Transition those properties (`transition-[translate,box-shadow]`); `transition-transform` won't animate them.
- **Page transitions:** React `<ViewTransition>` in `app/[locale]/template.tsx` (class `page`). The header (`site-header`) and the mobile bar (`action-bar`) are named so they stay still. The route loader hands over via `loader-out` (in `PageLoader`).
- **Hero / page heads:** `animate-stagger` utility (children rise one after another; tune with `[--stagger-base:…]`, `[--stagger-step:…]`); `marker` utility for the highlighter under accent words.
- **Scroll reveal** is pure CSS (scroll-driven animations, `animation-timeline: view()`): add `data-reveal` (element) or `data-stagger` (each direct child). No JS and nothing to hydrate; browsers without support just show the content. Don't reintroduce JS that mutates attributes of server-rendered elements, because it causes hydration mismatches.
- **Widgets:**
  - `CountUp`: stats count from 0 on first view, but never identifiers like "№" and never with reduced motion;
  - FAQ: smooth `::details-content` height.
- Above-the-fold content never waits for JS. Everything is disabled under `prefers-reduced-motion`.
- **Route loading state:** every route has a `loading.tsx` that renders `components/PageLoader.tsx` — daisyUI's ring loader with «Завантаження…» on a fixed full-screen overlay (z-index 200) that covers the header and footer and blurs them slightly (`backdrop-filter`); an in-flow spacer (`.page-loader-space`, one full screen `100svh`: a shorter one let the footer jump when the page arrived, CLS 0.27–0.29, 08.12) keeps the footer below (design 30.11; replaced the per-page skeletons). It relies on `<main>` having no transform/filter ancestors. daisyUI 5 (devDependency, pinned) is compiled with `include: loading; themes: false` in `globals.css`: only the `loading` classes exist, nothing else from the library (no themes/base styles, no `.btn`/`.card`…) — keep it that way, concept.css uses such names. When you add a route, add its `loading.tsx`.
- **Loading boundaries vs. 404s.** A `loading.tsx` makes the response stream, and a streamed response can't change its status to 404 any more. So:
  - list pages live in route groups (`services/(list)/`, `news/(list)/`, `blog/(list)/`, `(home)/`), so their loading boundary never wraps the detail pages;
  - every `[slug]/layout.tsx` checks `slugExists()` *before* the page's own loading state starts streaming;
  - there is no `[locale]/loading.tsx`.

  Keep this structure: unknown URLs must return a real HTTP 404.
- **Images:** use `components/FadeImage.tsx` inside a container with the `skeleton` class (shimmer, then fade and settle from a slight zoom). `next.config.ts` `images`: AVIF first, WebP fallback, optimized copies cached 31 days (`minimumCacheTTL`; Strapi media file names change on every upload, so a long cache is safe).
- **Loaders:** `Spinner.tsx` (buttons); page loading = one pulsing ring (`LoaderOverlay.tsx`, design 30.11, the old top progress bar is gone): `NavProgress.tsx` shows it from the click on an internal link (or `NAV_START_EVENT` for programmatic navigation) and keeps it until the new route has committed and its `loading.tsx` (`PageLoader`, registered in `route-loading.ts`) has unmounted; meanwhile `<html data-nav-loading>` hides the route's own copy, so the ring never restarts. On a first load `PageLoader` shows itself. Pending buttons: `disabled` + `aria-busy` + spinner + text.

### i18n
- Config: `web/src/i18n/config.ts`. UI strings: `web/src/i18n/dictionaries/{locale}.json` — **both files must have identical keys**; `uk.json` is the source of truth for the `Dictionary` type.
- Interpolation: `t('Hello {name}', { name })`; plurals: `plural(locale, n, forms)` (Intl.PluralRules).
- CMS content is localized in Strapi (i18n plugin); every data getter in `web/src/lib/strapi.ts` takes `locale`.
- Adding a language: add it to `locales` in both `web/src/i18n/config.ts` and `cms/src/seed/index.ts` (`LOCALES`), add a dictionary JSON, add a content file next to `cms/src/seed/content/uk.ts` (typed by `content/types.ts`).

### SEO
- Use `buildMetadata()` from `web/src/lib/seo.ts` in every `generateMetadata` (canonical, hreflang incl. `x-default`, OG, Twitter). It adds " — Бізнес Партнери" only when the title stays ≤ 60 characters (`seoTitle`) and pads descriptions under 100 characters with `meta.descriptionTail` (`seoDescription`). Long service/article titles get a short `seo.metaTitle` from `cms/src/seed/seo.ts`.
- The root layout sets no canonical/hreflang and no `index` robots directive (only googlebot preview hints), so the 404 page keeps a clean `noindex`. `poweredByHeader: false`.
- Organization JSON-LD includes `geo` when `global.mapQuery` is coordinates.
- JSON-LD helpers in `seo.ts`; render with `<JsonLd data={…} />`.
- Sitemap (`app/sitemap.ts`) lists every locale with alternates — add new routes there.
- OG images: `opengraph-image.tsx` + `lib/og.tsx` (fonts vendored in `web/src/assets/fonts`, no network).

### News
- Strapi type `api::news-item.news-item` ("Новина"): title, slug, date, tag, pinned, excerpt, cover, content, seo. Sorted pinned → date desc.
- Site: `/{locale}/news` (featured first card + grid), `/{locale}/news/[slug]` (NewsArticle JSON-LD), home `NewsSection` (latest 3, hidden when empty), RSS at `/{locale}/news/rss.xml` (linked via `alternates.types`), included in the sitemap.
- Seed: two **templates as drafts** (`cms/src/seed/news.ts`), created once — never invent published company news.

### Data / CMS
- Content types: `cms/src/api/*/content-types/*/schema.json`; shared components: `cms/src/components/shared`.
- **Content changes for existing databases** (the seed only fills an empty DB): write the update in `cms/src/seed/content-updates/` (one module per subject: `texts`, `hero-video`, `photos`, `client-logos`, `report-files`, `team-order`; shared uids and `save` / `uploadSeedAsset` in `shared.ts`) and register it in `CONTENT_UPDATES` in `cms/src/seed/updates.ts` (the registry + runner) with a new id; never reuse or reorder ids. Each runs once per database (done ids in the core store `bp` / `content-updates`), after the seed; a failing update is logged and retried on the next start. Change the seed files too, so new databases get the same content.
- Seed: `cms/src/seed/structure.ts` (slugs, categories, ordering, contacts — language-independent) + `cms/src/seed/content/{uk,en}.ts` (texts from the client brief, typed by `content/types.ts`). Seeding runs only on an empty DB (`SEED_ON_EMPTY`); `RESEED_CONTENT=true` (`npm run reseed`) deletes the seeded types first. Strapi limits: `seo.metaTitle` ≤ 70, `metaDescription` ≤ 170 characters.
- **Team order** (client 08.12.2026: «Наталя Цуприк завжди перша, потім Коваль Андрій Іванович, далі за алфавітом»): `getTeam` sorts with `lib/team-order.ts` `sortTeam()` (filter + `toSorted`, the input is never mutated): first the members with a «Порядок» (`order`) above 0, ascending, equal numbers alphabetically by surname in the page's language (uk names start with it, en names end with it) — Tsupryk 1, Koval 2, the rest of the original team `TEAM_ORDER_REST` = 3 (`structure.teamOrder`, written into existing databases by `2026-12-08-team-order`); then the members without one (empty or 0 — the field has no default, so everybody an editor adds) by `createdAt`, the newest at the bottom (client: «останні додані … внизу»). Member photos are portraits in a 4:3 frame: `PersonCard` keeps their top (`object-[50%_5%]`), so the face sits in the middle. All team cards of a list have the same size (`person.css`: `.team { grid-auto-rows: 1fr }`, the experience line at the bottom), with or without credentials/experience. There is no biography: the field `bio` was removed from the schema on 08.12.2026 (client: «забери поле біографія повністю»; Strapi drops the column on start); `HighlightTarget` marks the member a `/team#m-…` link points at.
- Pages backed by single types: home (`homepage`), about (`about-page`), career (`career-page`, plus `vacancy` collection; the quality-system text `about-page.quality` is shown on the career page at `#quality`). Reports page: `transparency-report` (year, title, file, `isCorrection`, `publishedOn`) — corrected versions are separate entries, originals stay published.
- Client logos («Нам довіряють»): the 16 clients of the old site + WIG (Western Investment Group, «Client 1» there, added 07.12.2026) in `legacy.clients`; their logos (from the old site, white margins trimmed) in `cms/seed-assets/clients/<file name of sourceUrl>`, attached by `2026-12-07-client-logos` (`clientLogos`: an editor's logo stays; a client the database lacks is created in both languages). Shown in colour on white plates in both themes (`.logo-img` in `logo-marquee.css`).
- Content from the client's **old site** (bp-audit.com.ua, Joomla): structure in `cms/src/seed/legacy.ts`, texts copied **word for word** in `cms/src/seed/old-site/{uk,en}.ts` (written as simple Markdown, converted by `seed/md.ts`; same text as the Claude Doc «Тексти старого сайту bp-audit.com.ua») — extra services (incl. «Консалтинг» = `biznes-konsaltynh`), old publications (publishedAt kept at 2018-10-02), client logos, certificate/recommendation scans (`api::document-image.document-image`, About page galleries — only entries with an image are shown), transparency reports 2019–2025 incl. corrected versions and balance sheets (`docType`), requisites (EDRPOU 37741155, register No. 4463), quality policy. Files are referenced by `sourceUrl`; `npm run import-media` (cms) downloads them into the media library (needs internet; `IMPORT_MEDIA_BASE` overrides the origin). Reports are seeded once, only when none exist. The client's PDFs (07.12.2026: transparency reports 2019–2025 incl. the corrected 2019/2020/2024 ones, and the 2022 financial statements on «Баланс … 2022») are in `cms/seed-assets/reports` (`legacy.reports[].file`); the content update `2026-12-07-report-files` uploads each onto its published entry (by year + isCorrection + docType) unless it already has a file. The last three (the corrected 2023 report, the 2023 and 2024 financial statements «Фінансова звітність малого підприємства») came the same evening and are attached by `2026-12-07-report-files-rest` (same function) — every report entry has its file now.
- Old URLs: `web/legacy-redirects.ts` (308 redirects via `next.config.ts` `redirects()`, skipped in the Pages demo). Add an entry when a Joomla URL needs a new target.
- Images from Strapi on a private IP (`STRAPI_URL=http://127.0.0.1:1337`) need `images.dangerouslyAllowLocalIP` (set automatically in `next.config.ts` for private hosts) — Next 16 blocks them otherwise.
- UI: `MapCard` in `concept/parts.tsx` (styled office map: dark contact panel + toned Google Maps iframe by `global.mapQuery` = coordinates of «вулиця Лемківська, 9а» from the client's Google Maps link (pin, JSON-LD geo; or the optional text `mapPlace`; identical card on home `#map` and contacts; links built by `lib/maps.ts` with **no place id parameters** — the Maps apps on iPhone/Android can't resolve `place_id:` / `query_place_id` / `destination_place_id` and search for the id text: «open» = `mapUrl`, a Google place-card link (`/maps/place/<name>/@lat,lng/data=…`; `ensureOfficeLocation` replaces the old shipped `place_id:` link), «route» = `dir/?api=1` to the place name from that link, else to the coordinates (never the localized address: «9A Lemkivska St» is another building); on phones «route» opens an app picker, the same on iPhone and Android (04.12, client's request; `RouteLink.tsx` + `route-sheet.css`, a native `<dialog>` bottom sheet portalled to body): iPhone = Apple Maps / Google Maps / Waze (iOS gives websites no system chooser), Android = Google Maps / Waze / «Інший навігатор» (`geo:lat,lng?q=lat,lng(siteName)` → the system «Open with» chooser); every link opens in the same tab; desktop = Google Maps in a new tab, no sheet; «open» stays Google Maps everywhere (`MapLink.tsx`: new tab on desktop, same tab on phones/tablets) — with `target="_blank"` iOS Safari ends on `about:invalid#zClosurez` and Android leaves an empty tab (04.12); `ensureOfficeLocation` in the CMS bootstrap moves databases still holding an old shipped point), `ScrollToTop` (fixed "back to top" button in the root layout; focuses `<main tabIndex=-1>`).
- Logo: `components/BrandMark.tsx` (inline SVG, also used by favicons and OG images) is a temporary redraw; replace it with the client's vector original.
- Strapi writes trigger `POST /api/revalidate` on the web app (`cms/src/index.ts` → `web/src/app/api/revalidate/route.ts`), secured by `REVALIDATE_SECRET`. Direct database writes (reseed, `ensure*` fixes) don't pass that middleware, so the CMS also pings it once after every start. In `next dev` CMS requests are not cached at all (`revalidate: 0`); in production they are cached for `REVALIDATE_SECONDS` (1 h) — and that cache survives restarts in `.next/cache`.
- Leads: server action `web/src/app/actions.ts`. The client must give a phone **or** an e-mail. The lead goes to:
  - Strapi `Lead`, via the website API token (it may create leads but never read them);
  - e-mail via `lib/mail.ts` (nodemailer, SMTP env): a notification to the company (Reply-To = client) and a localized confirmation to the client;
  - optionally Telegram.

  It counts as delivered if Strapi **or** e-mail succeeded. The validation errors come before the minimum-fill-time check, so an instant empty submit shows errors, never a fake "thank you".
- **Closed content API:** the Public role has no read access (`ensurePublicPermissions` removes it on every start unless `PUBLIC_CONTENT_API=true`) and nginx returns 403 for `/api/` on the CMS host. `lib/strapi.ts` sends `Authorization: Bearer STRAPI_WEB_TOKEN` on every read; the token «web-site» = `WEB_TOKEN_PERMISSIONS` (find/findOne of site types + `lead.create`), synced on every start by `ensureWebToken`. When you add a content type the site reads, add it to `SITE_READ` in `cms/src/seed/index.ts`. `STRAPI_URL` = internal address (data), `STRAPI_PUBLIC_URL` = address in visitors' browsers (`mediaUrl`).
- Content protection: Strapi `global.protection` (component `shared.content-protection`, all on by default, missing = all on) → `lib/protection.ts`. `<html data-protect="copy menu images print keys contacts">` drives CSS (globals.css: `user-select`, image drag, print notice) and `components/ContentProtection.tsx` (copy/cut/contextmenu/dragstart/shortcut listeners; form fields, `[data-allow-copy]` and tel/mailto links stay copyable). `robots.ts` adds AI crawlers (`AI_CRAWLERS`) when `blockAiCrawlers`; layout adds `noai` + `tdm-reservation` meta; `proxy.ts` answers 403 to AI crawlers, scraping tools and empty User-Agents (`lib/bots.ts`; only GET from non-local IPs, i.e. through nginx; setting cached 5 min; `BLOCK_BOTS=false` disables). With copying allowed, `ContentProtection` appends «Джерело: URL» to long copies. Certificate/letter scans go through `/api/document/[id]` (watermark by `lib/watermark.ts`, sharp; `documentImageUrl()`; toggle `watermarkDocuments`); the Pages demo uses the originals. Security headers (CSP, frame-ancestors, HSTS on https, COOP, nosniff, Permissions-Policy, tdm-reservation) in `next.config.ts` (not in the Pages demo).
- CMS bootstrap also: `ensureEditorPermissions` (Editor role gets Content Manager access to every `api::` type, adding only missing permissions), `ensureLeadListView` (Заявка list newest first, useful columns incl. `stage`; applied once per version marker `bpLeadView`) and `ensureAdminLabels` (Ukrainian field labels + help texts from `seed/admin-labels.ts`; only replaces raw field names or labels listed in `PREVIOUS_LABELS`, so admin edits stay). Every new schema field needs an entry in `ADMIN_LABELS` (a test enforces it). The admin UI offers Ukrainian (`src/admin/app.tsx`).
- Lead processing state is `stage` (new / in_progress / done / spam). Never name a field `status`: Strapi 5 reserves it (draft/published) and the admin can't show it. Rename migrations live in `cms/database/migrations/` (run before the schema sync).
- `npm run check-mail` (web) tests SMTP and sends a test e-mail. The Pages demo form shows «Демо-версія: заявку не надіслано» (no server there).
- Strapi drops `?status=draft` on anonymous API requests (`cms/src/index.ts`), so unpublished content never leaks.
- **Do not invent client facts** (registry numbers, prices, people, reviews). Unknown values stay as visible placeholders the client fills in Strapi.

## Tests

- **Unit + component** (Vitest): `web/tests/*.test.ts` (Node) and `*.test.tsx` (`// @vitest-environment jsdom`, Testing Library); alias `@` → `src`, `server-only` aliased to a stub; `STRAPI_URL=http://cms.test` in tests. `npm run test:coverage` enforces 90 % lines / 85 % branches on `src/lib`, `proxy.ts`, API routes and the tested components (CI runs it). `cms/tests/*.test.ts` (excluded from the Strapi tsconfig/build) with fake `strapi` objects.
- **End-to-end** (Playwright 1.63, pinned to the preinstalled browser build): `web/e2e/*.spec.ts`, desktop + Pixel 7, against a running production build + CMS (`E2E_BASE_URL`, `E2E_CMS_URL`). CI job `e2e` starts both from scratch; deploys wait for it. Bot tests send `x-real-ip` to look like an outside visitor.
- Covered: lead parsing/validation (`lib/lead.ts`), rate limiter + client IP (`lib/rate-limit.ts`), secret compare, SEO helpers, phone/format helpers, content protection settings, dictionary parity (uk = en keys and placeholders; plural objects may differ), legacy redirects (unique, targets exist in the seed), locale detection + bot blocking in `proxy.ts`, `lib/bots.ts`, watermark, data layer (`lib/strapi.ts` with mocked fetch), server action `submitLead`, API routes, components (`ContentProtection`, `Blocks`, `JsonLd`, `MapLink`, `RouteLink`, `ServiceCarousel`, `HomeHero`, `scroll-scene`); CMS: `md()`, seed integrity (slugs, both languages, team, reports, SEO title ≤ 70), middleware/admin security config, `ensureSecurityBaseline`, public permissions + website token, `ensureOfficeLocation`, admin labels, migrations, nginx/setup.sh guards.
- New pure helpers get a test; keep server-only code (`'use server'` files) thin and move logic into testable modules.

## Security

Full list with file locations: `docs/SECURITY.md`. When changing related code keep these invariants:
- `web/next.config.ts` CSP: add an origin only when a feature needs it (images from the CMS, frames from Google Maps). No third-party scripts.
- Lead form: honeypot + `startedAt` minimum fill time + `leadLimiter`/`leadGlobalLimiter`; all field cleaning in `lib/lead.ts`. The demo (`web/demo/actions.ts`) reuses `parseLead`.
- `/api/revalidate`: `secretMatches()` + blocked in nginx.
- CMS: `ensureSecurityBaseline` (no public sign-up, no public lead permissions) and `ensurePublicPermissions` (content API closed) run on every start; no `strapi::poweredBy`; CORS from `PUBLIC_URL` + `SITE_URL` (or `CORS_ORIGINS`); admin login rate limit in `config/admin.ts`.
- Server: `scripts/server/` (setup.sh, nginx templates with rate limits incl. page GETs, `/api/` closed on the CMS host, hotlink protection, `X-Real-IP`, fail2ban, backup). `valid_referers` must not repeat a name already in `server_names` (nginx refuses to start). The app trusts `X-Real-IP`/last `X-Forwarded-For` hop for rate limiting, so nginx must stay in front.
- CMS dependencies: Strapi 5.61.0 with `overrides` for `nodemailer` and `zod@^4` (security fixes). Re-run `npm audit --omit=dev` after upgrades. Vitest is 4.x in both apps (3.x had critical advisories); the advisories still left in the CMS are inside Strapi itself (see `docs/SECURITY.md`). npm 10.9 crashes when re-resolving the lockfiles (`reading 'edgesOut'`): `npm ci` works, change dependencies with `npx npm@11.21.2 install …`.

## CI/CD

- `.github/workflows/deploy.yml`:
  - every PR runs lint + unit/component tests with coverage + build + type-check, then the Playwright e2e job;
  - a push to `staging` / `main` rsyncs the code to the VPS and runs `scripts/server-deploy.sh`.
- `scripts/server-deploy.sh` builds in `releases/<id>`, health-checks, rolls back on failure, and links secrets/data from `shared/`.
- What is uploaded is controlled by `.deployignore`. Setup: `docs/CI-CD.md`.
- The CMS must type-check **without** `cms/types/generated` (it isn't in git), so don't rely on generated Strapi types.

## GitHub Pages preview

`.github/workflows/pages-demo.yml` + `web/scripts/prepare-pages-demo.mjs` build a static export (`PAGES_DEMO=1`).

- Anything you add that needs a server (route handlers reading the request, server actions, cookies, ISR, dynamic OG images) must either work under `output: 'export'` or be removed or replaced in `prepare-pages-demo.mjs`.
- Raw `<a href>` to internal non-page URLs must prefix `process.env.NEXT_PUBLIC_BASE_PATH`. `<Link>` handles it automatically.
- The runner's Strapi stops with the job, so `finish-pages-demo.mjs` copies `cms/public/uploads` into `out/uploads` and the workflow sets `STRAPI_PUBLIC_URL` to the Pages address: media URLs (`mediaUrl()`) point at the preview itself. Media must go through `mediaUrl()`, never `STRAPI_URL`.

## Never commit

`cms/.env`, `web/.env.local`, `cms/.tmp/` (SQLite DB + `web-token.txt`), `cms/public/uploads/`, `node_modules/`, `.next/`, `cms/dist/`, `*.log`.

## Code style

- Clean Code (Robert C. Martin) is the house standard: the skills in `.claude/skills/` (`typescript-clean-code` = the rule catalog C/E/F/G/N/T, `boy-scout` = leave touched code a little cleaner; third-party, MIT, see `THIRD-PARTY-NOTICE.md`) apply to every change. Keep functions small and at one level of abstraction, no dead code, no magic numbers, comments only for the why.
- TypeScript strict, server components by default; `'use client'` only for interactivity.
- Comments and docs in **English**. User-facing text goes into dictionaries/CMS, never hard-coded.
- Accessibility: semantic HTML, labelled controls, WAI-ARIA tabs pattern, visible focus, `prefers-reduced-motion`.
