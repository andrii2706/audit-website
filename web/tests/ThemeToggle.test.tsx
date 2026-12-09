// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ThemeToggle, { ThemeBoot, themeBootScript } from '@/components/concept/ThemeToggle';

let systemDark = false;
let systemListener: (() => void) | null = null;
beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  vi.stubGlobal('matchMedia', (q: string) => ({
    get matches() { return q.includes('dark') && systemDark; },
    media: q,
    addEventListener: (_: string, cb: () => void) => { systemListener = cb; },
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => { vi.unstubAllGlobals(); systemDark = false; systemListener = null; });

const runBoot = () => new Function(themeBootScript)();

describe('theme boot script', () => {
  it('follows the browser setting when nothing was chosen', () => {
    systemDark = true;
    runBoot();
    expect(document.documentElement.dataset.theme).toBe('dark');
    systemDark = false;
    runBoot();
    expect(document.documentElement.dataset.theme).toBe('light');
  });
  it('keeps a choice made under the same browser setting; drops it once the browser switched, and drops old or junk values', () => {
    systemDark = true;
    localStorage.setItem('bp-theme', 'light@dark');
    runBoot();
    expect(document.documentElement.dataset.theme).toBe('light');
    systemDark = false; // the browser went light since: the choice is gone, the site follows the browser
    localStorage.setItem('bp-theme', 'dark@dark');
    runBoot();
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('bp-theme')).toBeNull();
    for (const old of ['dark', 'purple@light']) {
      localStorage.setItem('bp-theme', old); // a value from before 08.12 pinned the theme forever
      runBoot();
      expect(document.documentElement.dataset.theme).toBe('light');
      expect(localStorage.getItem('bp-theme')).toBeNull();
    }
  });
});

describe('ThemeToggle', () => {
  it('switches the theme and changes its label; remembers only a choice that differs from the browser', () => {
    document.documentElement.setAttribute('data-theme', 'light');
    render(<ThemeToggle locale="uk" />);
    const btn = screen.getByRole('button', { name: 'Увімкнути темну тему' });
    fireEvent.click(btn);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('bp-theme')).toBe('dark@light');
    expect(screen.getByRole('button', { name: 'Увімкнути світлу тему' })).toBe(btn);
    fireEvent.click(btn);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('bp-theme')).toBeNull(); // the same as the browser: just follow it
  });
  it('uses English labels on the English site', () => {
    document.documentElement.setAttribute('data-theme', 'dark');
    render(<ThemeToggle locale="en" />);
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeTruthy();
  });
});

describe('ThemeBoot', () => {
  it('follows the browser while the page is open, also over an earlier click on the toggle', () => {
    render(<ThemeBoot />);
    systemDark = true;
    act(() => systemListener?.());
    expect(document.documentElement.dataset.theme).toBe('dark');
    localStorage.setItem('bp-theme', 'light@dark'); // the visitor chose light while the browser was dark
    systemDark = false;
    act(() => systemListener?.());
    systemDark = true; // and now the browser goes dark again: the site goes dark too
    act(() => systemListener?.());
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('bp-theme')).toBeNull();
  });
  it('puts the theme back when <html> loses it (language switch remounts the root layout)', () => {
    localStorage.setItem('bp-theme', 'dark@light');
    document.documentElement.removeAttribute('data-theme');
    const { unmount } = render(<ThemeBoot />);
    expect(document.documentElement.dataset.theme).toBe('dark');
    unmount();
    // No choice stored: the browser setting decides.
    localStorage.clear();
    systemDark = true;
    document.documentElement.removeAttribute('data-theme');
    render(<ThemeBoot />);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
