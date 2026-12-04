import { describe, expect, it } from 'vitest';
import { coordsOf, mapLinks, placeNameFrom } from '@/lib/maps';

const PLACE =
  'https://www.google.com/maps/place/%D0%B2%D1%83%D0%BB%D0%B8%D1%86%D1%8F+%D0%9B%D0%B5%D0%BC%D0%BA%D1%96%D0%B2%D1%81%D1%8C%D0%BA%D0%B0,+9%D0%B0,+%D0%9B%D1%8C%D0%B2%D1%96%D0%B2/@49.8531048,24.0258748,17z/data=!4m6!3m5!1s0x473add090ca801f5:0x5f79fa6afa5ef109';
const office = { mapQuery: '49.8531048,24.0258748', address: '9A Lemkivska St, Lviv, Ukraine', mapUrl: PLACE, siteName: 'Бізнес Партнери' };

describe('placeNameFrom', () => {
  it('reads the place name of a Google place-card link', () => {
    expect(placeNameFrom(PLACE)).toBe('вулиця Лемківська, 9а, Львів');
    expect(placeNameFrom('https://www.google.com/maps/place/Lviv+Opera')).toBe('Lviv Opera');
  });
  it('ignores other links and broken encodings', () => {
    expect(placeNameFrom('https://www.google.com/maps/place/?q=place_id:ChIJabc')).toBeNull();
    expect(placeNameFrom('https://maps.app.goo.gl/abc')).toBeNull();
    expect(placeNameFrom('https://www.google.com/maps/place/%E0%A4%A/')).toBeNull();
    expect(placeNameFrom(null)).toBeNull();
  });
});

describe('mapLinks', () => {
  it('opens the place card and routes to its name — no place id parameters for the phone apps', () => {
    const l = mapLinks(office, 'en');
    expect(l.open).toBe(PLACE);
    expect(l.route).toBe(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent('вулиця Лемківська, 9а, Львів')}`);
    expect(l.embed).toBe('https://www.google.com/maps?q=49.8531048%2C24.0258748&hl=en&z=17&output=embed');
    expect(l.open + l.route).not.toMatch(/place_id/);
  });
  it('replaces an old place_id link with the coordinates (never the localized address)', () => {
    const l = mapLinks({ ...office, mapUrl: 'https://www.google.com/maps/place/?q=place_id:ChIJBQeoDAndOkcRrtekOqNKLRY' }, 'uk');
    expect(l.open).toBe('https://www.google.com/maps/search/?api=1&query=49.8531048%2C24.0258748');
    expect(l.route).toBe('https://www.google.com/maps/dir/?api=1&destination=49.8531048%2C24.0258748');
  });
  it('keeps another custom http(s) link, rejects other schemes', () => {
    expect(mapLinks({ ...office, mapUrl: 'https://maps.app.goo.gl/abc' }, 'en').open).toBe('https://maps.app.goo.gl/abc');
    expect(mapLinks({ ...office, mapUrl: 'javascript:alert(1)' }, 'en').open).toBe('https://www.google.com/maps/search/?api=1&query=49.8531048%2C24.0258748');
  });
  it('falls back to the address without coordinates and searches the embed by mapPlace', () => {
    const l = mapLinks({ address: 'Львів, Лемківська 9а', mapPlace: 'Business Partners', mapUrl: null }, 'en');
    expect(l.route).toBe(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent('Львів, Лемківська 9а')}`);
    expect(l.embed).toContain('q=Business%20Partners&hl=en');
  });
});

describe('coordsOf', () => {
  it('reads «lat,lng» and rejects addresses and impossible values', () => {
    expect(coordsOf('49.8531048,24.0258748')).toEqual(['49.8531048', '24.0258748']);
    expect(coordsOf(' -33.8, 151.2 ')).toEqual(['-33.8', '151.2']);
    expect(coordsOf('вулиця Лемківська, 9а')).toBeNull();
    expect(coordsOf('95,24')).toBeNull();
    expect(coordsOf(null)).toBeNull();
  });
});

describe('phone route links', () => {
  it('Android: a geo: link to the exact point, labelled with the company name (system chooser of map apps)', () => {
    expect(mapLinks(office, 'uk').routeAndroid).toBe(`geo:49.8531048,24.0258748?q=49.8531048,24.0258748${encodeURIComponent('(Бізнес Партнери)')}`);
  });
  it('iPhone: Apple Maps directions to the exact point', () => {
    expect(mapLinks(office, 'uk').routeIos).toBe(`https://maps.apple.com/?daddr=49.8531048,24.0258748&q=${encodeURIComponent('Бізнес Партнери')}`);
  });
  it('without coordinates both use the address; brackets in the name never break the geo label', () => {
    const l = mapLinks({ address: 'Львів, Лемківська 9а', siteName: 'BP (Lviv)' }, 'en');
    expect(l.routeAndroid).toBe(`geo:0,0?q=${encodeURIComponent('Львів, Лемківська 9а')}`);
    expect(l.routeIos).toBe(`https://maps.apple.com/?daddr=${encodeURIComponent('Львів, Лемківська 9а')}&q=${encodeURIComponent('BP Lviv')}`);
    expect(mapLinks({ mapQuery: '49.85,24.02' }, 'en').routeIos).toBe('https://maps.apple.com/?daddr=49.85,24.02');
  });
});
