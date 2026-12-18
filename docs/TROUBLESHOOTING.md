# Troubleshooting

## `npm install` in `cms/` fails on `better-sqlite3` (Windows: "Could not find any Visual Studio installation")

```
prebuild-install warn install No prebuilt binaries found (target=23.11.1 …)
gyp ERR! find VS You need to install the latest version of Visual Studio
```

**Cause:** you're on a non-LTS Node version (23, 25…). `better-sqlite3` publishes prebuilt binaries only for LTS lines, so npm falls back to compiling C++. On Windows that needs Visual Studio Build Tools.

**Fix:** switch to Node 22.22.0 and reinstall. You don't need Visual Studio.

```powershell
nvm install 22.22.0
nvm use 22.22.0            # nvm-windows: run PowerShell as administrator
node -v               # v22.22.0
cd cms
Remove-Item -Recurse -Force node_modules, package-lock.json -ErrorAction SilentlyContinue
npm install
```

macOS/Linux: `rm -rf node_modules package-lock.json && npm install`.

## `EBADENGINE … undici@8.12.1 … Required: {"node":">=22.19.0"}`

Your Node 22 is too old (e.g. 22.14). Strapi 5.59 needs **22.19 or newer**: `nvm install 22.22.0 && nvm use 22.22.0`, then `npm install` again. `cms/scripts/check-node.mjs` / `web/scripts/check-node.mjs` (run before `dev`/`build`) prints the same advice.

## Web: `Cannot find module '@tailwindcss/postcss'` / two layouts in the import trace

- `npm install` wasn't run in `web/` after updating. Run it.
- If the trace mentions `src/app/layout.tsx`, the new version was unzipped **over** an old copy, and old files that conflict with `src/app/[locale]/` are still there. Unpack into an empty folder, or delete `src/app/layout.tsx`, `page.tsx`, `not-found.tsx`, `favicon.ico`, `posluhy/`, `korysne/` and `.next/`.

`scripts/check-node.mjs` (runs before `dev`/`build`) detects both cases and prints what to do.

## Strapi: `App keys are required` / `Missing … secret`

`cms/.env` is missing or its secrets are empty. Start the CMS with `npm run dev`: the `predev` step (`scripts/ensure-env.mjs`) creates the file and fills in missing secrets. Running `npx strapi develop` directly skips that step. You can also run `node scripts/setup.mjs` from the repo root.

## Strapi: `The upload folder … public/uploads doesn't exist`

Create it with `mkdir cms/public/uploads`. The `predev`/`prestart` npm scripts now create it automatically.

## Strapi: `unable to open database file`

`DATABASE_FILENAME` in `cms/.env` is empty or points to a missing folder. Set `DATABASE_FILENAME=.tmp/data.db`.

## Site shows empty sections / no services

- Is Strapi running and is `STRAPI_URL` correct in `web/.env.local`?
- Is the content **published** in the needed language?
- Did the first CMS start seed the DB? Seeding happens only if the DB was empty and `SEED_ON_EMPTY` isn't `false`. Check the Strapi log for `[seed]`.
- `npm run build` prerenders from Strapi. If the CMS was down during the build, pages fill in after the next revalidation, or rebuild.

## Site is empty after an update / log shows `[strapi] 403 … set STRAPI_WEB_TOKEN`

The CMS content API is closed to anonymous requests; the site reads it with the token «web-site». Check that `STRAPI_WEB_TOKEN` in `web/.env.local` (server: `shared/web.env.local`) is the CMS token: the CMS writes it to `cms/.tmp/web-token.txt` when it creates it (and fills an empty `STRAPI_WEB_TOKEN` itself). Lost token: Admin → Settings → API Tokens → delete «web-site», restart the CMS (a new token appears in `cms/.tmp/web-token.txt`), put it into the env file, restart / redeploy the site. `STRAPI_URL` must be the internal address (`http://127.0.0.1:1337`): nginx returns 403 for `/api/` on the public CMS address.

## `curl https://bp-audit.com.ua/…` returns 403 «Автоматизоване копіювання сайту заборонено»

Expected: scraping tools (curl, wget, python-requests…) and AI crawlers are blocked from outside (Налаштування сайту → Захист контенту → «Без ботів ШІ»). For checks use `curl -I` (HEAD is allowed), a browser User-Agent (`curl -A "Mozilla/5.0" …`), or run curl on the server against `http://127.0.0.1:3000`. To switch the hard block off entirely: `BLOCK_BOTS=false` in the web env + restart.

## Many quick page loads return 429 «Too Many Requests»

nginx allows ~5 page requests per second per address after a burst of 120 (stops bulk copying of the whole site). Normal browsing never reaches it; a crawler you run yourself (SEO audit) should slow down or run from the server.

## Lead form says "Something went wrong"

- `STRAPI_WEB_TOKEN` is missing or wrong. Take it from `cms/.tmp/web-token.txt`, or create a Custom token with only **Lead → create**.
- After resetting the CMS database a new token is generated. Update `web/.env.local` and restart the site.

## Edits in Strapi don't appear on the site

- `REVALIDATE_SECRET` must be identical in `cms/.env` and `web/.env.local`.
- `WEB_REVALIDATE_URL` must be reachable *from the CMS server* (e.g. `http://127.0.0.1:3000/api/revalidate`).
- The data cache also refreshes every hour by itself.
- After `npm run reseed` (or any change written straight into the database) the CMS pings the site once when it has started. If the site wasn't running then, restart the CMS once more, or delete `web/.next/cache` and restart the site. In `npm run dev` the site doesn't cache CMS data at all.

## Form says «Забагато заявок» / "Too many requests"

The site accepts 5 leads per visitor address per 10 minutes (and 200 per hour in total); nginx also limits POSTs to 10 per minute. It lifts by itself. To change the limits: `web/src/lib/rate-limit.ts` and `scripts/server/nginx/bp-audit-http.conf`. Behind a proxy other than our nginx make sure it sets `X-Real-IP`, otherwise all visitors share one limit.

## Lead e-mails don't arrive / requests don't appear in Strapi

- **Testing on the GitHub Pages demo?** It has no server: the form only validates and shows «Демо-версія: заявку не надіслано». Nothing is e-mailed or saved there. Test on a running server (local `npm start`, staging or production).
- Run `npm run check-mail` in `web/` (optionally `npm run check-mail -- you@example.com`): it connects to the SMTP server with the current settings and sends a test e-mail, or prints what is wrong.
- Is `SMTP_HOST` set in `web/.env.local`? If it's empty, e-mail is disabled (leads still go to Strapi).
- Check the site log for `[mail] …` errors (wrong password, port or TLS). Port 465 needs `SMTP_SECURE=true`; 587 needs `false`.
- Gmail / Google Workspace needs an **App Password**, not the normal password.
- Is there a recipient? `LEAD_EMAIL_TO` or the e-mail in Strapi → Global.
- Mail in spam: configure SPF/DKIM for the domain in `MAIL_FROM`. ukr.net is strict: send from a mailbox on bp-audit.com.ua (UAhosting SMTP) whose domain has SPF, not from a Gmail address.
- Requests in Strapi: **Content Manager → Заявка** (newest first). Leads are saved with the `STRAPI_WEB_TOKEN` from `web/.env.local`; a `[strapi] lead 401` line in the site log means the token belongs to another database: delete the token line value, restart the CMS (it writes a new one in dev) or create a token with `Lead → create` in Settings → API Tokens.

## `EADDRINUSE: address already in use :::3000`

Another process holds the port.

- Linux/macOS: `fuser -k 3000/tcp` or `lsof -i :3000`.
- Windows: `netstat -ano | findstr :3000`, then `taskkill /PID <pid> /F`.

## Styles or JS missing when running the standalone build

Run `npm start` (it uses `scripts/start-standalone.mjs`, which copies `.next/static` and `public` into the standalone folder). Don't run `node .next/standalone/server.js` directly.

## TypeScript errors about `.next/types` after moving routes

Delete `web/.next` and rebuild.


## `Argument of type '"api::…"' is not assignable to parameter of type 'ContentType'`

`cms/types/generated` was written by an older version of the project (for example after unzipping a new version over the old folder), so it doesn't know the new content types. TypeScript fails before Strapi gets to regenerate it. `npm run dev` now deletes an outdated `types/generated` automatically; on an older copy delete the folder by hand (`Remove-Item -Recurse -Force cms\types\generated` in PowerShell) and start again.

## Can't log in to the Strapi admin / «Forgot password» sends nothing

Strapi has no e-mail provider configured, so the admin can't send reset links. A wrong password is answered with
`400`; after 5 wrong tries in 5 minutes the login answers `429` — wait 5 minutes. Reset the password with the CLI; it
asks for the new one (at least 8 characters with an upper-case letter, a lower-case letter and a number). Don't put it
on the command line or into a file.

```bash
# Server (as root), production; staging: /srv/audit-staging/current/cms
cd /srv/audit/current/cms && sudo -u deploy -H npx strapi admin:reset-user-password --email <admin e-mail>

# Local (cms/ folder)
npx strapi admin:reset-user-password --email <admin e-mail>
```

More: [HOSTING-UAHOSTING.md → Admin password reset](HOSTING-UAHOSTING.md#admin-password-reset-no-e-mail).
