// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import en from '@/i18n/dictionaries/en.json';
import uk from '@/i18n/dictionaries/uk.json';
import ConsentNote from '@/components/concept/ConsentNote';
import { PrivacyHrefProvider } from '@/components/concept/PrivacyLink';

describe('ConsentNote: the lead form consent line', () => {
  it('is plain text while the privacy policy has no text', () => {
    const { container } = render(<ConsentNote dict={uk.form} />);
    expect(container.textContent).toBe(uk.form.consent);
    expect(container.querySelector('a')).toBeNull();
  });
  it('links «з обробкою персональних даних» to the policy once it exists, wording unchanged', () => {
    const { container } = render(<PrivacyHrefProvider href="/uk/privacy"><ConsentNote dict={uk.form} /></PrivacyHrefProvider>);
    expect(container.textContent).toBe(uk.form.consent);
    expect(screen.getByRole('link', { name: 'з обробкою персональних даних' }).getAttribute('href')).toBe('/uk/privacy');
  });
  it('reads the same as the plain line in English too', () => {
    const { container } = render(<PrivacyHrefProvider href="/en/privacy"><ConsentNote dict={en.form} /></PrivacyHrefProvider>);
    expect(container.textContent).toBe(en.form.consent);
    expect(screen.getByRole('link').getAttribute('href')).toBe('/en/privacy');
  });
});
