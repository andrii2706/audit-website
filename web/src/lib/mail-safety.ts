/**
 * The client confirmation e-mail goes to whatever address was typed into the form, so it must not carry text an
 * attacker chose (otherwise the form becomes a way to send spam/phishing «from» the firm's domain). Only a plain name
 * and a service name without links are echoed back; anything else falls back to the generic wording.
 */

/** Letters (any script), spaces, apostrophes and hyphens, up to 60 characters — or null. */
const NAME = /^\p{L}[\p{L}\p{M} '’ʼ-]{0,59}$/u;
export function greetingName(name?: string | null): string | null {
  const n = (name ?? '').trim().replace(/\s+/g, ' ');
  return NAME.test(n) ? n : null;
}

/** Anything that looks like a link, an address or a domain. */
const LINKISH = /https?:|www\.|@|[\p{L}\d-]+\.(?:[a-z]{2,}|укр|рф)(?![\p{L}\d])/iu;
export function safeService(service?: string | null): string | null {
  const s = (service ?? '').trim();
  if (!s || s.length > 150 || LINKISH.test(s)) return null;
  return s;
}
