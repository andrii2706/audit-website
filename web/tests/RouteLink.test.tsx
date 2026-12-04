// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RouteLink, { routeChoices } from '@/components/RouteLink';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0';
const hrefs = {
  google: 'https://www.google.com/maps/dir/?api=1&destination=x',
  apple: 'https://maps.apple.com/?daddr=1,2',
  geo: 'geo:1,2?q=1,2',
  waze: 'https://waze.com/ul?ll=1,2&navigate=yes',
};

// Did RouteLink cancel the link itself? Recorded after React's handlers ran; then the navigation jsdom can't do is
// stopped.
let cancelled: boolean[] = [];
const record = (e: Event) => { if ((e.target as Element).closest?.('a')) { cancelled.push(e.defaultPrevented); e.preventDefault(); } };
beforeEach(() => { cancelled = []; document.addEventListener('click', record); });
afterEach(() => { document.removeEventListener('click', record); vi.unstubAllGlobals(); document.documentElement.style.overflow = ''; });

const setup = async (userAgent: string, platform: string, locale: 'uk' | 'en' = 'uk') => {
  vi.stubGlobal('navigator', { ...navigator, userAgent, platform, maxTouchPoints: userAgent === WINDOWS ? 0 : 5 });
  vi.useFakeTimers();
  render(<RouteLink hrefs={hrefs} locale={locale} title="Прокласти маршрут" subtitle="м. Львів, вул. Лемківська, 9А">Маршрут</RouteLink>);
  await act(async () => { vi.runAllTimers(); });
  vi.useRealTimers();
  return screen.getByRole('link', { name: 'Маршрут' });
};
const sheetLinks = () => within(screen.getByRole('dialog', { hidden: true })).getAllByRole('link', { hidden: true });

describe('routeChoices', () => {
  it('iPhone: Apple Maps, Google Maps, Waze; Android: Google Maps, Waze and the system chooser', () => {
    expect(routeChoices('ios', hrefs, 'uk').map((c) => c.label)).toEqual(['Apple Карти', 'Google Maps', 'Waze']);
    expect(routeChoices('android', hrefs, 'uk').map((c) => c.href)).toEqual([hrefs.google, hrefs.waze, hrefs.geo]);
    expect(routeChoices('android', hrefs, 'en').at(-1)).toMatchObject({ label: 'Other navigation app', hint: 'choose on your phone' });
    expect(routeChoices('handheld', hrefs, 'uk').map((c) => c.key)).toEqual(['google', 'waze']);
  });
});

describe('<RouteLink>', () => {
  it('desktop: plain Google Maps link in a new tab, no sheet', async () => {
    const a = await setup(WINDOWS, 'Win32');
    expect(a.getAttribute('href')).toBe(hrefs.google);
    expect(a.getAttribute('target')).toBe('_blank');
    fireEvent.click(a);
    expect(cancelled).toEqual([false]);
    expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
  });
  it('iPhone: the tap opens the app picker instead of following the link', async () => {
    const a = await setup(IPHONE, 'iPhone');
    expect(a.hasAttribute('target')).toBe(false);
    expect(a.getAttribute('aria-haspopup')).toBe('dialog');
    fireEvent.click(a);
    expect(cancelled).toEqual([true]);
    const dialog = screen.getByRole('dialog', { hidden: true });
    expect(dialog.getAttribute('aria-labelledby')).toBe(screen.getByText('Прокласти маршрут').id);
    expect(screen.getByText('м. Львів, вул. Лемківська, 9А')).toBeTruthy();
    expect(sheetLinks().map((l) => l.getAttribute('href'))).toEqual([hrefs.apple, hrefs.google, hrefs.waze]);
    for (const l of sheetLinks()) expect(l.hasAttribute('target')).toBe(false);
    expect(document.documentElement.style.overflow).toBe('hidden');
    fireEvent.click(screen.getByRole('button', { name: 'Скасувати', hidden: true }));
    expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
    expect(document.documentElement.style.overflow).toBe('');
  });
  it('Android: Google Maps, Waze and «Інший навігатор» (geo:); the backdrop and Esc close it', async () => {
    const a = await setup(ANDROID, 'Linux armv8l');
    fireEvent.click(a);
    expect(sheetLinks().map((l) => l.getAttribute('href'))).toEqual([hrefs.google, hrefs.waze, hrefs.geo]);
    expect(screen.getByText('Інший навігатор')).toBeTruthy();
    fireEvent.click(screen.getByRole('dialog', { hidden: true }));
    expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
    fireEvent.click(a);
    fireEvent(screen.getByRole('dialog', { hidden: true }), new Event('cancel'));
    expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
  });
  it('choosing an app closes the sheet behind it; modifier clicks are left to the browser', async () => {
    const a = await setup(IPHONE, 'iPhone', 'en');
    fireEvent.click(a);
    expect(screen.getByText('Apple Maps')).toBeTruthy();
    vi.useFakeTimers();
    fireEvent.click(sheetLinks()[1]);
    await act(async () => { vi.runAllTimers(); });
    vi.useRealTimers();
    expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
    cancelled = [];
    fireEvent.click(a, { metaKey: true });
    expect(cancelled).toEqual([false]);
    expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
  });
});
