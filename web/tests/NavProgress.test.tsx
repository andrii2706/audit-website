// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nav = vi.hoisted(() => ({ pathname: '/uk' }));
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname, useParams: () => ({ locale: 'uk' }) }));

import NavProgress, { NAV_START_EVENT } from '@/components/NavProgress';
import { routeLoaderMounted } from '@/components/route-loading';

function clickLink(href: string) {
  const a = document.createElement('a');
  a.href = href;
  a.addEventListener('click', (e) => e.preventDefault());
  document.body.appendChild(a);
  act(() => a.click());
  a.remove();
}

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

describe('NavProgress', () => {
  beforeEach(() => {
    vi.useRealTimers();
    nav.pathname = '/uk';
    window.history.replaceState(null, '', '/uk');
  });
  afterEach(() => document.documentElement.removeAttribute('data-nav-loading'));

  it('shows the ring overlay on an internal link click and hides it once the new page is there', async () => {
    const { rerender } = render(<NavProgress label="Завантаження…" />);
    expect(screen.queryByRole('status')).toBeNull();
    clickLink('/uk/about');
    expect(screen.getByRole('status').className).toContain('is-global');
    expect(screen.getByRole('status').querySelector('.loading-ring')).not.toBeNull();
    expect(document.documentElement.hasAttribute('data-nav-loading')).toBe(true);
    nav.pathname = '/uk/about';
    rerender(<NavProgress label="Завантаження…" />);
    await flush();
    expect(screen.queryByRole('status')).toBeNull();
    expect(document.documentElement.hasAttribute('data-nav-loading')).toBe(false);
  });

  it('stays up while the route loading state is on screen, then goes', async () => {
    const { rerender } = render(<NavProgress label="L" />);
    clickLink('/uk/team');
    let unmountLoader = () => {};
    act(() => { unmountLoader = routeLoaderMounted(); });
    nav.pathname = '/uk/team';
    rerender(<NavProgress label="L" />);
    await flush();
    expect(screen.getByRole('status')).toBeTruthy();
    act(() => unmountLoader());
    await flush();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('ignores external links, same-page links and modified clicks; starts on NAV_START_EVENT', () => {
    render(<NavProgress label="L" />);
    clickLink('https://example.com/x');
    clickLink('/uk#contact');
    expect(screen.queryByRole('status')).toBeNull();
    act(() => { window.dispatchEvent(new Event(NAV_START_EVENT)); });
    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('gives up after 15 s if the navigation never finishes', () => {
    vi.useFakeTimers();
    render(<NavProgress label="L" />);
    clickLink('/uk/blog');
    expect(screen.getByRole('status')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(15000); });
    expect(screen.queryByRole('status')).toBeNull();
    vi.useRealTimers();
  });
});
