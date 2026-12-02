// One-off (02.12.2026): adds mail.helloAnon to the uk/en dictionaries — the greeting used by the client confirmation
// e-mail when the typed name isn't a plain name (lib/mail-safety.ts). Safe to run again; keeps CRLF line endings.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const VALUES = { uk: 'Вітаємо!', en: 'Hello,' };
for (const [locale, value] of Object.entries(VALUES)) {
  const file = fileURLToPath(new URL(`../src/i18n/dictionaries/${locale}.json`, import.meta.url));
  const raw = readFileSync(file, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const dict = JSON.parse(raw);
  if (!dict.mail) throw new Error(`${locale}.json has no "mail" section`);
  if (dict.mail.helloAnon) {
    console.log(`${locale}.json: mail.helloAnon already there`);
    continue;
  }
  const mail = {};
  for (const [k, v] of Object.entries(dict.mail)) {
    mail[k] = v;
    if (k === 'hello') mail.helloAnon = value;
  }
  if (!mail.helloAnon) mail.helloAnon = value;
  dict.mail = mail;
  writeFileSync(file, JSON.stringify(dict, null, 2).replace(/\n/g, eol) + eol);
  console.log(`${locale}.json: added mail.helloAnon`);
}
