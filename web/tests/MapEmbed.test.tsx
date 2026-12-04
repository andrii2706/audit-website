// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import MapEmbed from '@/components/MapEmbed';
import type { Global } from '@/lib/strapi';

const labels = { title: 'Як нас знайти', office: 'Офіс', open: 'Відкрити в Google Maps', route: 'Прокласти маршрут', phone: 'Телефон', email: 'Пошта', hours: 'Графік' };
const g = {
  siteName: 'Бізнес Партнери',
  address: 'вулиця Лемківська, 9а, Львів',
  mapQuery: '49.8531048,24.0258748',
  mapUrl: 'https://www.google.com/maps/place/%D0%9B%D0%B5%D0%BC%D0%BA%D1%96%D0%B2%D1%81%D1%8C%D0%BA%D0%B0,+9%D0%B0/@49.8531048,24.0258748,17z',
  phone: '+380322424242',
} as Global;

describe('<MapEmbed>', () => {
  it('routes to the office place by name, opens its card and embeds the map by coordinates', () => {
    const { container } = render(<MapEmbed locale="uk" global={g} labels={labels} />);
    const route = screen.getByRole('link', { name: new RegExp(labels.route) }).getAttribute('href')!;
    expect(route).toBe(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent('Лемківська, 9а')}`);
    expect(screen.getByRole('link', { name: new RegExp(labels.open) }).getAttribute('href')).toBe(g.mapUrl);
    const iframe = container.querySelector('iframe')!;
    expect(iframe.getAttribute('src')).toMatch(/^https:\/\/www\.google\.com\/maps\?q=49\.8531048%2C24\.0258748&hl=uk/);
  });
  it('searches by mapPlace when set, and works without a Maps link', () => {
    const { container } = render(<MapEmbed locale="en" global={{ ...g, mapPlace: 'Business Partners Lviv', mapUrl: null }} labels={labels} withInfo={false} />);
    expect(container.querySelector('iframe')!.getAttribute('src')).toContain('q=Business%20Partners%20Lviv&hl=en');
    expect(screen.getByRole('link', { name: new RegExp(labels.route) }).getAttribute('href')).toContain('destination=49.8531048%2C24.0258748');
    expect(screen.getByRole('link', { name: new RegExp(labels.open) }).getAttribute('href')).toContain('maps/search/?api=1&query=');
  });
  it('opens external map links safely', () => {
    render(<MapEmbed locale="uk" global={g} labels={labels} />);
    for (const a of screen.getAllByRole('link').filter((l) => l.getAttribute('target') === '_blank')) expect(a.getAttribute('rel')).toContain('noopener');
  });
});
