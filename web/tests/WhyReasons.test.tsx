// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import WhyReasons from '@/components/concept/WhyReasons';

const reasons = [
  { id: 1, title: '15+ років досвіду', text: 'Глибока експертиза та перевірені часом рішення' },
  { id: 2, title: 'Суспільний інтерес', text: 'Виконуємо обов’язковий аудит' },
  { id: 3, title: 'Надаємо послуги підприємствам, що становлять суспільний інтерес.' },
];

describe('WhyReasons', () => {
  it('shows the heading, the text and the lead, then the reasons as an accordion with the first one open', () => {
    const { container } = render(<WhyReasons title="Чому обирають нас?" paras={['Перший абзац.', 'Другий абзац.']} lead="Чому нас обирають:" reasons={reasons} />);
    expect(screen.getByRole('heading', { level: 2 }).id).toBe('why-title');
    expect(container.querySelectorAll('.why-p')).toHaveLength(2);
    expect(container.querySelector('.why-lead')?.textContent).toBe('Чому нас обирають:');
    const details = container.querySelectorAll('details');
    expect(details).toHaveLength(2);
    expect(details[0].open).toBe(true);
    expect(details[1].open).toBe(false);
    expect(details[0].getAttribute('name')).toBe(details[1].getAttribute('name'));
    expect(details[1].querySelector('summary')?.textContent).toContain('02');
    expect(details[1].textContent).toContain('Виконуємо обов’язковий аудит');
  });

  it('also renders every reason as a timeline step with its text (shown on phones)', () => {
    const { container } = render(<WhyReasons title="T" paras={[]} reasons={reasons} />);
    const steps = container.querySelectorAll('.why-tl li');
    expect(steps).toHaveLength(3);
    expect(steps[1].querySelector('h3')?.textContent).toBe('Суспільний інтерес');
    expect(steps[1].querySelector('p')?.textContent).toBe('Виконуємо обов’язковий аудит');
    expect(steps[2].querySelector('p')).toBeNull();
  });

  it('shows a reason without text as a plain row and leaves out an empty lead', () => {
    const { container } = render(<WhyReasons title="T" paras={[]} reasons={reasons} />);
    const row = container.querySelector('.why-row');
    expect(row?.textContent).toContain('03');
    expect(row?.textContent).toContain('становлять суспільний інтерес');
    expect(container.querySelector('.why-lead')).toBeNull();
  });
});
