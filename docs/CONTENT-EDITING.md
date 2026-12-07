# Content editing guide (Strapi admin)

Admin panel: `https://cms.<domain>/admin` (locally http://localhost:1337/admin). The interface language is set per user under **Profile → Interface language** (Ukrainian or English). Field labels and help texts in the Content Manager are Ukrainian (`cms/src/seed/admin-labels.ts`).

The illustrated manual for the client's staff (Ukrainian) is the Claude Doc «Як користуватися адмінкою сайту bp-audit.com.ua».

## Languages

Every piece of content exists in 2 languages: **uk** (main) and **en**.

- Use the **locale switcher** at the top right of an entry to choose the language you're editing.
- Fields with a 🌐 icon are translated per language. Other fields (phone, e-mail, links, logos) are shared and change everywhere at once.
- To add a new service, create it in Ukrainian first, then switch the locale and fill each translation. A language without a translation won't show the item on that language's site.
- **Slug** (the URL part) can differ per language, but keep it lowercase Latin with hyphens.

## Publishing

Entries have **Draft** and **Published** states. Only published content appears on the site. After you click **Publish** (or **Save** on a published entry), the site updates within a few seconds. No developer is needed.

## Where things are

| On the site                          | In the admin (Content Manager)                    |
| ------------------------------------ | ------------------------------------------------- |
| Phones (2), e-mail, address, map link, working hours, messengers, footer, default SEO | **Налаштування сайту** (Global) |
| Home hero, deadline card, stats, "why us", industries, section titles, process, request form block | **Головна сторінка** (Homepage) |
| About page: intro, reasons, mission, values, principles, history, register, quality system | **Сторінка «Про компанію»** |
| Career page: intro, "working here", FAQ, empty-vacancies note | **Сторінка «Кар'єра»** (+ **Вакансія** for each opening) |
| Certificates and recommendation letters (About page) | **Документ (сертифікат / рекомендація)**: title, kind, image. Shown only when an image is uploaded |
| Client logos (home «Нам довіряють») | **Client logo**: name + logo (a name without a logo is shown as text) |
| Transparency reports (`/reports`) | **Звіт про прозорість**: one entry per file; a corrected report is a new entry with «Виправлена версія» on, keep the original published |
| Services list and pages              | **Service** (+ **Service category**)              |
| Large tiles on the home page         | Service → `featured` = true, sorted by `order`    |
| "Who we help" tabs                   | **Audience** (pick related services)              |
| Team                                 | **Team member**                                   |
| FAQ                                  | **FAQ** (sorted by `order`)                       |
| Company news                         | **Новина** (News): date, tag, «pinned», cover, text |
| Blog / insights                      | **Article**                                       |
| "Trusted by" logos                   | **Client logo**                                   |
| Form submissions                     | **Заявка**: change «Етап обробки» (`stage`) as you process them |

## Publishing news

1. **Content Manager → Новина → Create new entry** (or open one of the two `[Шаблон]` templates: they are drafts with instructions).
2. Fill in:
   - **Title** and a short **excerpt** of 1–2 sentences, shown in lists, search results and RSS;
   - **date**;
   - optionally a **tag** (e.g. "Законодавство") and a **cover** image;
   - the **content**.
3. **Pinned** keeps an important item at the top of the news page.
4. Switch the locale (top right) and translate. Each language is published separately.
5. Click **Publish**. The news appears on `/news`, on the home page and in the RSS feed within seconds. **Unpublish** removes it just as quickly.

Delete the two templates once you have your own news. They won't come back.

## Home page video

The window on the home page's first screen shows the video set in Strapi, otherwise the animated globe. The site ships with a stock video (people signing an agreement, Pexels licence: free for commercial use), which the CMS attaches by itself on its first start when the field is empty. Replace it with the client's own footage the same way.

1. **Content Manager → Головна сторінка → «Головний екран: відео»** → upload an **MP4** (H.264). Keep it short (10–30 s, looped), **without sound** (it always plays muted), ideally up to ~15 MB and 1920 px wide. The same video is used for both languages.
2. Click **Save**. The video plays only while the window is on screen; visitors who turn off animations in their system see its first frame.
3. To go back to the globe, remove the file from the field and save.

## Service «what you get» lists

On a service page, the «Що ви отримуєте» list turns into numbered cards when **every** item is written as `Title: text` (e.g. «Підтвердження для регуляторів (АМКУ, НКЦПФР та НБУ): офіційні висновки…»). With an odd number of items the last card is wide and dark; short names in brackets at the end of its title (АМКУ, НКЦПФР, НБУ) are shown as a list beside the text. If any item has no «: », the page shows an ordinary bulleted list.

The heading above the list is the service's **«Заголовок списку «Що ви отримуєте»»** field (e.g. «Професійно проводимо:»); empty = «Що ви отримуєте». **«Заголовок на сторінці послуги»** replaces the big heading on the service page only (the name stays in menus, cards and breadcrumbs); empty = the name.

## Home page texts under the numbers and «Чому обирають нас?»

**«Цифри: текст під ними»** and **«Чому нас обирають: текст»** are plain text: leave an empty line between paragraphs. In the «why» text the paragraphs are shown under the heading «Чому обирають нас?» on the left, and the **last** paragraph (it introduces the list, e.g. «Чому нас обирають приватні та державні клієнти, інвестори й кредитори:») closes that column. The reasons (Головна → «Переваги») are an accordion on the right on computers: the title is the row, the text opens on click (the first one is open). On phones and tablets they are a timeline with every text visible. A reason without text is shown with its title only.

The client's texts come from the brief word for word, including its spelling; change them only on the client's instruction.

## Transparency reports

The law requires the reports for the last 7 calendar years on the site, and a corrected report must not replace the original.

1. **Content Manager → Звіт про прозорість → Create new entry**.
2. Fill **year**, **title** (e.g. «Звіт про прозорість за 2025 рік»), **publishedOn** and upload the PDF into **file**.
3. Balance sheets are entries with **docType = balance** for the same year.
4. For a corrected version create a **new** entry for the same year with **«Виправлена версія» (isCorrection)** switched on and, optionally, a short **note** (what was corrected). Leave the original published: the page lists both, original first.
5. Switch the locale to **en** and fill the title there too (the file and dates are shared).

To add only a file to an existing entry (e.g. a balance sheet already listed with «Файл ще не завантажено»), open the entry, click **file → upload** (PDF), **Save** and **Publish**. The site shows the change within a minute.

The PDFs the client gave on 07.12.2026 (reports 2019–2025, the corrected 2019, 2020 and 2024 ones, the 2022 financial statements) are attached automatically on the first CMS start after the update. Still to upload by hand: the corrected 2023 report and the 2023 and 2024 balance sheets.

## Vacancies

**Вакансія**: title, employment (e.g. «Повна зайнятість»), duties, requirements, conditions. Write one item per line in the three text fields; the site turns lines into bullet lists. While there are no published vacancies, the career page shows the note from **Сторінка «Кар'єра» → vacanciesEmpty** and a «Надіслати резюме» button (mailto to the e-mail in site settings).

## Map

**Налаштування сайту → mapQuery** = the office coordinates «lat,lng» (now 49.8531048,24.0258748 = «вулиця Лемківська, 9а» in Google Maps, the point the client sent). The embedded map puts its pin exactly there, «Прокласти маршрут» leads there and search engines get them. **mapUrl** is the «Відкрити в Google Maps» link (the «вулиця Лемківська, 9а» card in Google Maps). **mapPlace** is optional: text the map searches for instead of the coordinates (e.g. a company name once it has its own Google Maps listing). To move the pin: open the building in Google Maps, copy the two numbers after `!3d` and `!4d` in the address bar (the pin; the numbers after `@` are only the camera) into mapQuery as «lat,lng». The home page and the contacts page show the same map card.

## Content protection

**Налаштування сайту → «Захист контенту»** (one block, the same for both languages). Every switch is on by default:

| Switch | What it does |
| --- | --- |
| enabled | Master switch: off disables all of the below |
| blockCopy | No text selection, copy, cut or «select all» (form fields stay usable) |
| blockContextMenu | No right-click menu |
| blockImageSaving | No dragging images out or long-press «save image» on phones |
| blockPrint | Printing shows a notice instead of the page |
| blockShortcuts | Blocks Ctrl/⌘+S, P, U and the developer-tools shortcuts (F12, Ctrl+Shift+I/J/C) |
| blockAiCrawlers | AI crawlers (GPTBot, ClaudeBot, CCBot, Perplexity…), scraping tools (python-requests, curl, wget, HTTrack, headless browsers) and clients without a User-Agent get **403**; robots.txt and `noai` meta say the same. Search engines and link previews (Google, Bing, Telegram, Facebook…) are never blocked. Takes effect within 5 minutes |
| watermarkDocuments | Certificate and recommendation-letter scans are shown, opened and saved only as a copy with «bp-audit.com.ua» across it (the original stays in the media library) |
| allowContactCopy | Phone numbers and e-mails can still be selected and copied |

When copying is allowed (blockCopy off), a copied fragment longer than ~80 characters gets «Джерело: <page address>» appended.

Always on (server):
- the CMS data can't be downloaded as JSON from `cms.…/api/…` (closed to the public; only the site reads it with its token);
- page downloads are rate-limited (≈5 per second per visitor after a burst of 120) — bulk copying of the whole site gets «429»;
- images from the CMS and the site can't be embedded by other websites (hotlink protection);
- pages can't be shown inside other sites (`X-Frame-Options`, `frame-ancestors`) and carry a text-and-data-mining reservation (`tdm-reservation`, `/.well-known/tdmrep.json`) + «© … Усі права захищено» in the footer.

No website can make copying impossible: what a browser shows can be photographed, screenshotted or retyped. These measures stop casual copying, ready-made scraping tools and AI crawlers, and make copies traceable (watermarks, source line).

## Requests by e-mail

Every request from a site form arrives in **Content Manager → Заявка** (newest first) and, when SMTP is configured, also by e-mail to the address in **Global → e-mail** (or `LEAD_EMAIL_TO`). Click **Reply** in your mail client to answer the client directly. Clients who leave an e-mail get an automatic confirmation in their language.

## SEO fields

Services, articles and Global have an **SEO** component:

- **Meta title**: up to about 60 characters. If empty, the page title is used.
- **Meta description**: 140–160 characters. If empty, the excerpt is used.

Preview images for social networks are generated automatically from the title. Write unique titles and descriptions for every language.

## Images

- Upload through **Media Library**. Use JPG/WebP for photos and PNG/SVG for logos.
- Upload originals at least 1600px wide. The site resizes them automatically.
- Always fill **Alternative text** (describe the image). It matters for accessibility and search.

## Rich text

Service descriptions and articles use the block editor. Use **Heading 2/3** for structure, not bold text. Keep paragraphs short. Links should have meaningful text, not "click here".

## Don'ts

- Don't delete a locale or rename slugs of popular pages without telling the developer. Old links would break.
- Don't put phone numbers or prices into images. Search engines can't read them.
- Don't publish invented reviews, ratings or certificates.
