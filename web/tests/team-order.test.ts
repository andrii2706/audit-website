import { describe, expect, it } from 'vitest';
import { sortTeam, surname } from '@/lib/team-order';

const REST = 3;
const uk = [
  { name: 'Стельмах Володимир Романович', order: REST },
  { name: 'Шиганов Володимир Олексійович', order: REST },
  { name: 'Коваль Андрій Іванович', order: 2 },
  { name: 'Устінова Олена Євгенівна', order: REST },
  { name: 'Цуприк Наталія Андріївна', order: 1 },
  { name: 'Шевчук Любов Михайлівна', order: REST },
  { name: 'Мирончук Надія Романівна', order: REST },
];
const en = [
  { name: 'Volodymyr Stelmakh', order: REST },
  { name: 'Volodymyr Shyhanov', order: REST },
  { name: 'Andrii Koval', order: 2 },
  { name: 'Olena Ustinova', order: REST },
  { name: 'Natalia Tsupryk', order: 1 },
  { name: 'Liubov Shevchuk', order: REST },
  { name: 'Nadiia Myronchuk', order: REST },
];
const names = (list: { name: string }[]) => list.map((m) => m.name);

describe('sortTeam', () => {
  it('puts Tsupryk first, Koval second, then the rest by surname in Ukrainian alphabetical order', () => {
    expect(names(sortTeam(uk, 'uk'))).toEqual([
      'Цуприк Наталія Андріївна',
      'Коваль Андрій Іванович',
      'Мирончук Надія Романівна',
      'Стельмах Володимир Романович',
      'Устінова Олена Євгенівна',
      'Шевчук Любов Михайлівна',
      'Шиганов Володимир Олексійович',
    ]);
  });

  it('sorts English names by surname (the last word), not by first name', () => {
    expect(names(sortTeam(en, 'en'))).toEqual([
      'Natalia Tsupryk', 'Andrii Koval', 'Nadiia Myronchuk', 'Liubov Shevchuk', 'Volodymyr Shyhanov', 'Volodymyr Stelmakh', 'Olena Ustinova',
    ]);
  });

  it('puts members added later without a place (order empty or 0) at the bottom, the newest last', () => {
    const team = [
      { name: 'Маркіян Бурак', order: 0, createdAt: '2026-12-08T17:20:00.000Z' },
      ...uk,
      { name: 'Анастасія Продан', order: null, createdAt: '2026-12-08T17:19:00.000Z' },
    ];
    expect(names(sortTeam(team, 'uk')).slice(0, 2)).toEqual(['Цуприк Наталія Андріївна', 'Коваль Андрій Іванович']);
    expect(names(sortTeam(team, 'uk')).slice(-2)).toEqual(['Анастасія Продан', 'Маркіян Бурак']);
  });

  it('keeps an unknown creation time after the known ones and leaves the input untouched', () => {
    const input = [{ name: 'Б Б' }, { name: 'А А', order: null, createdAt: '2026-01-01T00:00:00.000Z' }];
    expect(names(sortTeam(input, 'uk'))).toEqual(['А А', 'Б Б']);
    expect(names(input)).toEqual(['Б Б', 'А А']);
  });
});

describe('surname', () => {
  it('is the first word of a Ukrainian name and the last of an English one', () => {
    expect(surname('  Коваль Андрій Іванович ', 'uk')).toBe('Коваль');
    expect(surname('Andrii Koval', 'en')).toBe('Koval');
  });
});
