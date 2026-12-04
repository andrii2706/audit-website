/**
 * Google Maps links for the office card. They must work in the desktop browsers and in the Google Maps apps on
 * iPhone and Android, so no place id parameters: the apps don't resolve `place_id:` / `query_place_id` /
 * `destination_place_id` and search for the id as text («Немає результатів», 04.12).
 *
 * - open: the place-card link from the CMS (`mapUrl`, «google.com/maps/place/<name>/@lat,lng/data=…», what Google
 *   itself shares; every app and browser opens it), else a documented `api=1` search;
 * - route: documented `dir/?api=1` to the place name taken from that link (Google resolves it to the same card),
 *   else to the coordinates. Never the localized address: «9A Lemkivska St» finds another building 60 m away.
 */
export type MapSource = { mapQuery?: string | null; mapPlace?: string | null; mapUrl?: string | null; address?: string | null };
export type MapLinks = { embed: string; open: string; route: string };

const BASE = 'https://www.google.com/maps';

/** An editor-supplied link is used only when it is a plain http(s) URL. */
function httpUrl(url?: string | null): string | null {
  const u = url?.trim();
  return u && /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : null;
}

/** «вулиця Лемківська, 9а, Львів…» from `…/maps/place/<name>/@…`; null for other links. */
export function placeNameFrom(url?: string | null): string | null {
  const raw = url?.match(/\/maps\/place\/([^/?#@]+)/)?.[1];
  if (!raw) return null;
  try {
    const name = decodeURIComponent(raw.replace(/\+/g, ' ')).trim();
    return name || null;
  } catch {
    return null;
  }
}

export function mapLinks(g: MapSource, locale: string): MapLinks {
  const point = (g.mapQuery || g.address || '').trim();
  const link = httpUrl(g.mapUrl);
  // A place_id link (shipped before 04.12) only works in desktop browsers.
  const usable = link && !/place_id/i.test(link) ? link : null;
  const name = placeNameFrom(usable);
  const embed = `${BASE}?q=${encodeURIComponent(g.mapPlace || point)}&hl=${locale}&z=17&output=embed`;
  const route = `${BASE}/dir/?api=1&destination=${encodeURIComponent(name || point)}`;
  const open = usable ?? `${BASE}/search/?api=1&query=${encodeURIComponent(point)}`;
  return { embed, open, route };
}
