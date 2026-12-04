// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MapLink, { isHandheld, platformOf } from '@/components/MapLink';

const nav = (userAgent: string, platform = '', maxTouchPoints = 0) => ({ userAgent, platform, maxTouchPoints });
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
const FIREFOX_WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';

afterEach(() => vi.unstubAllGlobals());

describe('isHandheld', () => {
  it('detects iOS (any browser), iPadOS desktop mode and Android', () => {
    expect(isHandheld(nav(IPHONE))).toBe(true);
    expect(isHandheld(nav('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) EdgiOS/131.0 Mobile/15E148 Safari/605.1.15'))).toBe(true);
    expect(isHandheld(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15', 'MacIntel', 5))).toBe(true);
    expect(isHandheld(nav(ANDROID))).toBe(true);
  });
  it('treats desktop browsers (Firefox, Edge, Chrome, Safari on a Mac) as desktop', () => {
    expect(isHandheld(nav(FIREFOX_WIN, 'Win32'))).toBe(false);
    expect(isHandheld(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15', 'MacIntel', 0))).toBe(false);
  });
});

describe('platformOf', () => {
  it('tells iOS (incl. iPadOS desktop mode), Android and desktop apart', () => {
    expect(platformOf(nav(IPHONE))).toBe('ios');
    expect(platformOf(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15', 'MacIntel', 5))).toBe('ios');
    expect(platformOf(nav(ANDROID))).toBe('android');
    expect(platformOf(nav(FIREFOX_WIN, 'Win32'))).toBe('desktop');
  });
});

describe('<MapLink>', () => {
  const renderLink = async () => {
    vi.useFakeTimers();
    render(<MapLink href="https://www.google.com/maps/dir/?api=1&destination=1%2C2">Маршрут</MapLink>);
    await act(async () => { vi.runAllTimers(); });
    vi.useRealTimers();
    return screen.getByRole('link', { name: 'Маршрут' });
  };
  it('opens in a new tab on desktop', async () => {
    vi.stubGlobal('navigator', { ...navigator, userAgent: FIREFOX_WIN, platform: 'Win32', maxTouchPoints: 0 });
    const a = await renderLink();
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toContain('noopener');
    expect(a.getAttribute('href')).toContain('google.com/maps/dir');
  });
  it('opens in the same tab on an iPhone', async () => {
    vi.stubGlobal('navigator', { ...navigator, userAgent: IPHONE, platform: 'iPhone', maxTouchPoints: 5 });
    const a = await renderLink();
    expect(a.hasAttribute('target')).toBe(false);
    expect(a.getAttribute('href')).toContain('maps/dir/?api=1');
  });
});
