import { describe, expect, it } from 'vitest';
import { greetingName, safeService } from '@/lib/mail-safety';

describe('greetingName', () => {
  it('keeps plain names in any script', () => {
    expect(greetingName('Олена')).toBe('Олена');
    expect(greetingName("  Анна-Марія   О’Коннор ")).toBe('Анна-Марія О’Коннор');
    expect(greetingName('John Smith')).toBe('John Smith');
  });
  it('drops anything that could carry a message or a link', () => {
    for (const bad of ['evil.com', 'Перейдіть на http://x.y', 'Ваш рахунок заблоковано!', 'a@b.c', 'Іван 0501234567', '', undefined, 'x'.repeat(61)]) {
      expect(greetingName(bad)).toBeNull();
    }
  });
});

describe('safeService', () => {
  it('keeps service names, including abbreviations with dots', () => {
    expect(safeService('Обов’язковий аудит')).toBe('Обов’язковий аудит');
    expect(safeService('Аудит неприбуткових організацій, в т.ч. звітів за грантовими проектами')).not.toBeNull();
  });
  it('drops links, addresses, domains and very long text', () => {
    for (const bad of ['https://x.io', 'див. www.site', 'mail me@x.org', 'prize.com', 'приз.укр', 'x'.repeat(151), '', null]) {
      expect(safeService(bad)).toBeNull();
    }
  });
});
