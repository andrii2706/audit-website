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
export type MapSource = { mapQuery?: string | null; mapPlace?: string | null; mapUrl?: string | null; address?: string | null; siteName?: string | null };
/**
 * `route` is for desktop browsers. Phones get their own (04.12): Android `routeAndroid` = a `geo:` link, for which
 * the system shows its own «Open with» chooser of the installed map apps (Google Maps, Waze, OsmAnd…; or opens the
 * visitor's default one); iPhone / iPad `routeIos` = Apple Maps, which every iPhone has — iOS offers websites no
 * chooser of map apps; `routeWaze` = Waze's universal link (the app, or its web page without it). On phones the
 * site shows a picker of these (`RouteLink`).
 */
export type MapLinks = { embed: string; open: string; route: string; routeAndroid: string; routeIos: string; routeWaze: string };

/** «49.8531048,24.0258748» → [lat, lng]; null for an address. */
export function coordsOf(q?: string | null): [string, string] | null {
  const m = q?.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
  return m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 ? [m[1], m[2]] : null;
}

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

  // Phones go to the exact point when the CMS has coordinates (the pin «вулиця Лемківська, 9а»), else to the address.
  const ll = coordsOf(g.mapQuery);
  const label = (g.siteName || '').replace(/[()]/g, '').trim();
  // geo:lat,lng?q=lat,lng(Label) — the label names the pin in Google Maps; other apps ignore it.
  const routeAndroid = ll
    ? `geo:${ll[0]},${ll[1]}?q=${ll[0]},${ll[1]}${label ? encodeURIComponent(`(${label})`) : ''}`
    : `geo:0,0?q=${encodeURIComponent(point)}`;
  const routeIos = `https://maps.apple.com/?daddr=${ll ? `${ll[0]},${ll[1]}` : encodeURIComponent(point)}${label ? `&q=${encodeURIComponent(label)}` : ''}`;
  const routeWaze = `https://waze.com/ul?${ll ? `ll=${ll[0]},${ll[1]}` : `q=${encodeURIComponent(point)}`}&navigate=yes`;
  return { embed, open, route, routeAndroid, routeIos, routeWaze };
}
