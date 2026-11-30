// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const params = vi.hoisted(() => ({ value: {} as { locale?: string } }));
vi.mock('next/navigation', () => ({ useParams: () => params.value }));

import PageLoader from '@/components/PageLoader';

describe('PageLoader', () => {
  it('announces loading in the page language with the daisyUI ring', () => {
    params.value = { locale: 'en' };
    const { container } = render(<PageLoader />);
    expect(screen.getByRole('status').textContent).toBe('Loading…');
    expect(container.querySelector('.loading.loading-ring')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('falls back to Ukrainian for a missing or unknown locale', () => {
    params.value = { locale: 'xx' };
    render(<PageLoader />);
    expect(screen.getByRole('status').textContent).toBe('Завантаження…');
  });
});
