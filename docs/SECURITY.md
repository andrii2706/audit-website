# Security

What protects the site, the CMS, the data and the server — and where each measure lives in the code.
Checked on 2026-12-18 (dependencies re-audited, Strapi 5.67.0; production build + CMS + nginx config from
`scripts/server`, unit/component/e2e tests).

## Overview

| Layer | Threat | Measure | Where |
| --- | --- | --- | --- |
| Browser | XSS, injected scripts, data exfiltration | Content-Security-Policy: code/styles/fonts/data only from the site, images also from the CMS, frames only Google Maps, `object-src 'none'`, `base-uri`/`form-action 'self'` | `web/next.config.ts` (`CSP`) |
| Browser | Clickjacking, embedding the site elsewhere | `frame-ancestors 'none'` + `X-Frame-Options: DENY` (site and CMS) | `web/next.config.ts`, `cms/config/middlewares.ts` |
| Browser | Downgrade to http, cookie theft | HSTS 1 year (only when the site URL is https), `upgrade-insecure-requests` | `web/next.config.ts`, `cms/config/middlewares.ts` |
| Browser | MIME sniffing, referrer leaks, unwanted APIs | `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, mic, geolocation, payment, usb, FLoC/Topics off), `Cross-Origin-Opener-Policy: same-origin` | `web/next.config.ts` |
| Lead form | Spam bots | Hidden honeypot field + minimum fill time 2.5 s → bots get a silent "ok", nothing is stored or sent | `web/src/lib/lead.ts`, `LeadForm.tsx` |
| Lead form | Flooding the CMS / mailbox | 5 leads per IP per 10 min, 200 per hour in total (app) + 10 POST/min per IP (nginx) | `web/src/lib/rate-limit.ts`, `scripts/server/nginx/bp-audit-http.conf` |
| Lead form | Header/log injection, oversized input | Control and bidi characters stripped, one-line fields, strict length limits, phone/e-mail validation | `web/src/lib/lead.ts` |
| Lead form | CSRF | Next.js server actions reject calls whose `Origin` is not the site | Next.js (built in) |
| Website ↔ CMS | Forged cache refresh | `/api/revalidate` needs `REVALIDATE_SECRET` (constant-time compare) and is blocked in nginx — only reachable from the server itself | `web/src/app/api/revalidate/route.ts`, `web/src/lib/secret.ts`, nginx template |
| CMS API | Downloading the whole site as JSON | Content API **closed to anonymous requests** (Public role has no read permissions, removed on every start; `PUBLIC_CONTENT_API=true` reopens) and to the internet (`location /api/ { return 403; }` in nginx). The site reads it server-side with its token | `cms/src/seed/index.ts` (`ensurePublicPermissions`), nginx template, `web/src/lib/strapi.ts` |
| CMS API | Reading leads / personal data | No public role or token can read leads; lead permissions are removed from Public/Authenticated on every start | `ensureSecurityBaseline` |
| CMS API | Misuse of the website token | Token «web-site» may only read published site content and **create** leads (no read/update/delete of leads); extra rights are reset on every start; stored only in `web.env.local` | `cms/src/seed/index.ts` (`ensureWebToken`) |
| CMS API | Leaking drafts | Anonymous `?status=draft` is dropped, so unpublished content is never served | `cms/src/index.ts` |
| CMS API | Fake visitor accounts | Public sign-up (`/api/auth/local/register`) disabled on every start | `ensureSecurityBaseline` |
| CMS API | Calls from other websites | CORS allow-list: the site and the CMS only (`SITE_URL`, `PUBLIC_URL`, or `CORS_ORIGINS`) | `cms/config/middlewares.ts` |
| CMS API | Big uploads / bodies | JSON/forms ≤ 1 MB, uploads ≤ 50 MB — the body parser (`formidable.maxFileSize`) and the upload plugin (`sizeLimit`, Strapi's default would be 1 GB) set to the same value (nginx: site 2 MB, CMS 50 MB) | `cms/config/middlewares.ts`, `cms/config/plugins.ts`, nginx template |
| CMS API | Strapi's MCP endpoint | Off in Strapi (`server.mcp` never enabled, tested) and closed in nginx (`location = /mcp { return 403; }`) | `cms/config/server.ts`, nginx template |
| CMS uploads | Malicious files | SVG and executables refused; only images, video, audio, PDF, Office, text | `cms/config/plugins.ts` |
| CMS uploads | Hotlinking (other sites using the files) | nginx `valid_referers` on `/uploads/` (search engines allowed) | nginx template |
| CMS admin | Password guessing | Strapi: 5 attempts / 5 min per account + IP; nginx: 10/min per IP; fail2ban blocks repeat offenders for 1 h | `cms/config/admin.ts`, nginx template, `fail2ban-jail.local` |
| CMS admin | Access from anywhere | Optional: `ADMIN_ALLOW_IPS` (setup.sh) lets only the office reach `/admin` (`allow …; deny all;`); empty = open. No basic auth (it clashes with the admin's own `Authorization` header) | `scripts/server/setup.sh`, nginx template |
| CMS admin | Over-privileged editors | Roles: Super Admin (owner), **Editor** for staff (content + leads, no settings/users) | `ensureEditorPermissions` |
| CMS admin | Information leaks | No `X-Powered-By: Strapi`; no NPS/promo pop-ups | `cms/config/middlewares.ts`, `cms/config/admin.ts` |
| Content | Casual copying | Selection/copy/right-click/print/save/shortcut blocking (switchable in the CMS); when copying is allowed, long fragments get «Джерело: <URL>» | `web/src/lib/protection.ts`, `ContentProtection.tsx`, `globals.css` |
| Content | AI crawlers and scraping tools | **Hard 403** for AI crawlers, scraping libraries/site downloaders/headless browsers and empty User-Agents (search engines and link previews allowed; HEAD and local requests allowed); follows «Без ботів ШІ»; `robots.txt` (38 AI crawlers), `noai`, `tdm-reservation` header + `/.well-known/tdmrep.json` | `web/src/lib/bots.ts`, `web/src/proxy.ts`, `robots.ts`, `public/.well-known/tdmrep.json` |
| Content | Bulk download of all pages | nginx: 5 page requests/s per IP after a burst of 120 → 429 (static JS/CSS unlimited) | `bp-audit-http.conf` (`bp_site_get`), nginx template |
| Content | CPU load through the watermark endpoint | `/api/document/` limited to 2 requests/s per IP (burst 20) in nginx; made-up ids get a 404 before any image work; results cached in memory | `bp-audit-http.conf` (`bp_document`), nginx template, `route.ts` |
| Content | Reuse of certificate / letter scans | Shown only as watermarked copies («bp-audit.com.ua» across the image, ≤ 1600 px, metadata stripped) from `/api/document/{id}`; originals' URLs never appear in the HTML; switchable («Водяний знак на документах») | `web/src/lib/watermark.ts`, `src/app/api/document/[id]/route.ts` |
| Content | Embedding our images elsewhere | Hotlink protection on CMS `/uploads/` and the site's `/_next/image` | nginx template |
| Content | Scripts planted through rich text | Links in CMS texts allow only http(s)/mailto/tel/relative (no `javascript:`/`data:`), text is never rendered as HTML | `web/src/components/Blocks.tsx` (`safeHref`) |
| Secrets | Leaks via git / deploys | `.env` files, database and uploads are never committed or uploaded (`.gitignore`, `.deployignore`); on the server they live in `shared/` with `chmod 600`; GitHub keeps only the SSH key | `.gitignore`, `.deployignore`, `scripts/server/setup.sh` |
| Server | Open ports | ufw: only SSH, 80, 443. Strapi and Next listen on 127.0.0.1 only | `setup.sh`, `cms.env` (`HOST=127.0.0.1`), `server-deploy.sh` |
| Server | SSH brute force | Keys only, no passwords, root only with a key, `MaxAuthTries 4`, fail2ban | `setup.sh` |
| Server | Unpatched OS | `unattended-upgrades` installs security updates daily | `setup.sh` |
| Server | Version disclosure, slow clients | `server_tokens off`, body/header timeouts | `bp-audit-http.conf` |
| Server | Dotfiles | nginx denies `/.*` except `/.well-known/` | nginx template |
| Server | Staging in search results | Staging site and CMS send `X-Robots-Tag: noindex, nofollow` (nginx; production never) on top of `NO_INDEX=true` | `setup.sh`, nginx template |
| Server | Usage data to third parties | Strapi and Next.js telemetry off (`STRAPI_TELEMETRY_DISABLED`, `NEXT_TELEMETRY_DISABLED` in the env files) | `setup.sh`, `scripts/setup.mjs`, `.env.example` |
| Data | Loss | Nightly SQLite snapshot + uploads archive + env files (mode 600, `/srv/backups` 700), 14 days, production only; optional encrypted off-server copy with rclone (`/etc/bp-audit-backup.env`) | `scripts/server/backup.sh`, `scripts/server/setup.sh` |
| Dependencies | Known vulnerabilities | Weekly Dependabot PRs (merged by hand) + weekly `npm audit --omit=dev` workflow | `.github/dependabot.yml`, `.github/workflows/audit.yml` |
| Deploys | Broken release taking the site down | Health checks + automatic rollback; production deploys can require your approval in GitHub | `scripts/server-deploy.sh`, GitHub environment |
| Deploys | Broken nginx / expired certificate unnoticed | After each deploy GitHub checks `SITE_URL/uk` (production: 200 + HSTS) and `CMS_URL/_health` from outside | `.github/workflows/deploy.yml` |
| Personal data | Visitors not told what happens to their data | Privacy policy page from the CMS (client's / lawyer's text); linked from the form's consent line and the footer once it has text, 404 until then | `api::privacy-page`, `web/src/lib/privacy.ts` |

## Verified

- Production build: no CSP violations on 9 page types, Google Maps embed and the lead form work.
- `GET /api/leads` without a token → 403; with the website token → 403; `POST /api/leads` without a token → 403.
- `POST /api/auth/local/register` → "Register action is currently disabled"; `/api/users` → 403; drafts not returned.
- 6th lead from one address within 10 minutes → "Too many requests" message; 6th wrong admin password → 429.
- nginx: `/api/revalidate` and `/.env` → 403, `/.well-known/` → 200, admin login → 429 after the burst, site POSTs →
  429 after 11, hotlinked upload → 403, `Server: nginx` without a version.
- Closed API: `GET /api/services|global|news-items` anonymously → 403 (directly and through nginx); with the website token → 200; `GET /api/leads` with the token → 403.
- Through nginx with an outside client address: GPTBot, ClaudeBot, python-requests, wget, curl, empty User-Agent → 403; Chrome, Googlebot, TelegramBot → 200; `curl -I` → 200. 200 page requests in a row → 122 × 200, then 429.
- Certificates: the About page links only to `/api/document/{id}` (watermarked JPEG); the original upload URL is absent from the HTML; `/_next/image` with a foreign Referer → 403.
- Tests: web 168 unit/component tests (98 % lines), CMS 48, Playwright e2e 79 (desktop + phone) incl. headers, bots, closed API, protection, form.
- **Dependencies, 18.12.2026** (`npm audit`; dev and production give the same numbers in the CMS):

  | | Before | After |
  | --- | --- | --- |
  | `web` | 3 (1 critical: `vite` < 7.3.8; `semver`, `minimatch`) | **0** |
  | `cms` | 40 (2 critical, 11 high, 27 moderate) | **29, 0 critical** (13 high, 16 moderate) |

  - **Website:** `npm audit fix` within the allowed ranges, lockfile only: `vite` 7.3.8 (critical: dev-server remote
    code execution; Vitest only — `npm audit fix` wanted `vite` 8, kept on 7.x with a temporary override; the same day the
    test tooling moved to Vitest 5 + `vite` 8 on its own branch, still 0 advisories), `semver`
    6.3.2 / 7.8.6, `minimatch` 11.0.18. Next.js stays 16.4.6 (no advisories, latest 16.4 patch).
  - **Strapi 5.61.0 → 5.67.0** (`@strapi/strapi`, `@strapi/database`, `@strapi/plugin-users-permissions`, in step)
    removed: `tar` 7 (≈30 high: symlink escapes and memory exhaustion when extracting archives —
    `strapi import`/`transfer`), `vite` < 6.4.6 in the admin tooling (critical), `dompurify` < 3.5 (high), `stream-json`
    (DoS / prototype pollution in the import CLI), the older `@hono/node-server` and `glob` advisories.
  - `@strapi/plugin-cloud` (Strapi Cloud deploy button, unused) removed.
  - `overrides` (next to `nodemailer`, `zod@^4`, `ws`): `"semver@^7": "^7.8.6"`, `"semver@^5": "^5.7.3"` (ReDoS in range
    parsing).
  - **Left** — all inside Strapi, each needs a major version Strapi has to adopt; none is reachable with visitor input
    (the content API is closed, `/admin` is for logged-in editors, nginx in front):
    - `react-router` 6 / `react-router-dom` 6 in the admin UI (open redirects, ReDoS in route matching, SSR
      deserialization): the admin is a client-side SPA for logged-in editors; paths are the admin's own routes, there is
      no server rendering. Needs react-router 7. Most "high" lines are `@strapi/*` packages counted only because they
      depend on it or on `zod` 3.
    - `zod` 3 in `koa-body` / `koa-session`: validates the body-parser / session **options** from our own config at
      start-up, never request data; koa-session uses zod-3-only APIs, so it can't be overridden.
    - `@hono/node-server` 1.x (`serveStatic` path decoding): used only by Strapi's MCP endpoint, which is off
      (`server.mcp`) and closed in nginx (`/mcp` → 403); Strapi doesn't serve static files through it.
    - `css-what` (admin build tooling), `glob` / `minimatch` / `rimraf` (CLI and build: patterns we write).
  - Rules: **never `npm audit fix --force` in `cms/`** (it installs Strapi 4). Repeat these checks before every Strapi
    upgrade (audit before/after, `npm ci` with npm 10, type-check, tests, admin build, start on the existing and on an
    empty database, closed API) and stay on the old version when a release reports more. Lockfiles are made with npm
    10, which CI uses; npm 11 only if npm 10 crashes (`reading 'edgesOut'`), then check `npm ci` with npm 10 (an npm 11
    lockfile was rejected on 18.12: «Missing: date-fns@4.4.0»).
  - Upload limit: `upload.config.sizeLimit` = 50 MB = `formidable.maxFileSize` of `strapi::body`; Strapi 5.67 warns at
    start-up when they differ (test in `cms/tests/config.test.ts`).
- Lead confirmation e-mail (02.12): it goes to any address typed into the form, so it only echoes a plain name
  (letters, spaces, apostrophes, hyphens) and a service name without links (`lib/mail-safety.ts`), else generic wording;
  at most 2 confirmations per address a day and 30 an hour in total (`confirmLimiter`, `confirmGlobalLimiter`). The
  company notification is not limited by these.

## Operating rules

- Change every password of the old hosting and remove the previous developer's FTP accounts, SSH keys and API tokens.
  Never put passwords in the repository, docs or CI.
- Create the first Strapi admin right after the first deploy (until then the registration page is open).
- Give staff the **Editor** role; keep Super Admin for the owner and the developer. Remove people who leave.
- Use long unique passwords (a password manager); Strapi has no 2FA in the Community edition.
- Strapi admin password reset (the admin can't e-mail reset links): `npx strapi admin:reset-user-password` on the
  server, see [HOSTING-UAHOSTING.md → Admin password reset](HOSTING-UAHOSTING.md#admin-password-reset-no-e-mail).
- Keep `REVALIDATE_SECRET`, `APP_KEYS` and the other secrets only in `shared/*.env`; rotating `APP_KEYS`/JWT secrets logs everyone out.
- Update regularly: `npm outdated` in `cms/` and `web/`; Dependabot PRs go to `main` (production — there is no staging
  server), so merge them only after a manual check ([CI-CD.md → Dependency updates](CI-CD.md#6-dependency-updates)).
- Don't set `PUBLIC_CONTENT_API=true` or point `STRAPI_URL` at the public CMS address: the site must read the CMS on 127.0.0.1 with its token.
- What a browser displays can always be photographed or retyped; the measures above stop tools and bots and make copies traceable. For a found copy, the watermark, the «Джерело» line and the dated publication in the CMS are the evidence.
- Leads contain personal data (name, phone, e-mail): delete old ones in the admin when they are no longer needed.
