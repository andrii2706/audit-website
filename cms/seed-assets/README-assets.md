# Seed assets

Files the CMS puts into its media library by itself (see `src/seed/updates.ts`).

- `hero-signing.mp4` — video for the home page's first screen (Homepage → «Головний екран: відео»).
  Source: Pexels, «People Signing an Agreement» by Werner Pfennig,
  https://www.pexels.com/video/people-signing-an-agreement-6952021/ — Pexels License (free for commercial use,
  no attribution needed; https://www.pexels.com/license/). Prepared for the site: 1920×1080, no sound, slowed
  to 1.5×, the last second cross-fades into the first so the loop has no visible jump (18.5 s, ≈3.7 MB).

- `hero-mining.mp4` — the home page video chosen by the client on 07.12.2026 (an open-pit mine from above), replaces
  `hero-signing.mp4` via the content update `2026-12-07-hero-mining`. Source: Pexels video 8382429,
  https://www.pexels.com/video/8382429/ — Pexels License. Prepared for the site: the first 20 s of the 4K original,
  1920×1080, 30 fps, no sound, H.264 CRF 27, faststart (≈3.2 MB).

- `hero-handshake.jpg` — still photo for the home page's first screen (Homepage → «Заставка — фото»; shown instead of
  the video). The client's own picture, sent on 09.12.2026 («ця фотка має бути замість відео на заставці»): two
  business silhouettes shaking hands in front of a glass wall. Converted from PNG to JPEG (quality 85), size kept
  (734×1195, ≈100 KB). Attached by `2026-12-09-hero-image` when the field is empty.

- `services/<slug>.jpg` — one photo per service (field «Обкладинка», the home tiles and the services page; updates
  `2026-12-07-service-photos`, `2026-12-07-service-photos-stock` and, for the consulting and legal services,
  `2026-12-08-service-photos-rest`). Free photos from Pexels (Pexels License: free
  for commercial use, no attribution needed), chosen for each service on 07.12.2026, resized to max 1600 px
  (very tall ones centre-cropped to 3:4). Pexels ids: obovyazkovyy-audyt 8296977, initsiatyvnyy-audyt 7888809,
  perevirka-zvitu-diia-city 12899191, due-diligence 7821674, nadannia-vpevnenosti 8428059, uzghodzheni-protsedury
  8293635, ohliad-promizhnoi-zvitnosti 7054380, audyt-neprybutkovykh-orhanizatsii
  7156178, perevirka-zvitu-defence-city 3912981, taksonomiia-xbrl 5834234, pidhotovka-do-e-audytu 6779226,
  audyt-dlia-nktspfr 5831251. Consulting and legal services (08.12.2026, 1600 px wide): podatkove-planuvannia 7433839,
  podatkovyi-konsaltynh 8439657, metodolohiia-obliku-msfz 7658352, reorhanizatsiia-likvidatsiia 8473782,
  finansova-ekspertyza 7580704, rozrobka-biznes-planiv 7693692, kompleksnyi-analiz-diialnosti 4990534,
  biznes-konsaltynh 36765718, legal-due-diligence 8112131, korporatyvne-pravo 7875891, sudove-predstavnytstvo 5668481,
  dohovirne-pravo-zed 14020705, suprovid-hrantiv-mtd 17178100, litsenzuvannia-akredytatsiia 9858904,
  finansovyi-monitorynh 8353773, ekspertni-konsultatsii 8112148, yurydychnyi-suprovid-biznesu 8731037. To change a photo: Strapi → Послуга → «Обкладинка».
  Replaced on 09.12.2026 by pictures the client chose on Pinterest (originals, not resized; update
  `2026-12-09-service-photos-pinterest`): obovyazkovyy-audyt (magnifier «Audit», i.pinimg.com a0/76/97/a076970a…),
  podatkovyi-konsaltynh («TAX», df/66/55/df665583…), kompleksnyi-analiz-diialnosti (analytics dashboards,
  fb/00/d4/fb00d4b8…). Pinterest gives no licence: the client is responsible for the right to use them.

- `industries/*.jpg` — photos for the home «Галузі» slider (update `2026-12-07-industry-photos`, map `INDUSTRY_PHOTOS`
  in `src/seed/updates.ts`): ONUR Group pictures, with their permission (agro, production, road works, a
  construction site, a quarry, a solar park).

  `health.jpg` (Pexels 10827916, doctors in white coats in a hospital corridor) and `securities.jpg` (Pexels 11798250,
  stock-exchange charts) — free Pexels licence, added 10.12.2026 by `2026-12-10-industry-photos-rest`.
- `clients/*` — client logos from the client's old site (bp-audit.com.ua/images/…, file names as in
  `legacy.clients[].sourceUrl`), white margins trimmed (07.12.2026). Update `2026-12-07-client-logos`.

- `reports/*.pdf` — the client's transparency reports 2019–2025 (incl. the corrected 2019, 2020, 2023 and 2024 ones) and
  the financial statements for 2022, 2023 and 2024 («Фінансова звітність малого підприємства»), given on 07.12.2026,
  unchanged. Attached to the «Звіт про прозорість» entries by `2026-12-07-report-files` and
  `2026-12-07-report-files-rest` (map: `src/seed/legacy.ts`, `reports[].file`).