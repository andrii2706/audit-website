import type { Locale } from '@/i18n/config';

/** What the sort needs of a team member: the editor's «Порядок», the name in the page's language, when it was added. */
export type Ordered = { name: string; order?: number | null; createdAt?: string | null };

/**
 * Surname of a name as the seed writes it: Ukrainian names start with it («Коваль Андрій Іванович»), English ones
 * end with it («Andrii Koval»).
 */
export function surname(name: string, locale: Locale): string {
  const words = name.trim().split(/\s+/);
  return (locale === 'uk' ? words[0] : words[words.length - 1]) ?? '';
}

const hasPlace = (m: Ordered) => (m.order ?? 0) > 0;
const addedAt = (m: Ordered) => (m.createdAt ? Date.parse(m.createdAt) : Number.POSITIVE_INFINITY);

/**
 * Team order (client 08.12.2026):
 * 1. members with a «Порядок» above 0 by that number — Tsupryk 1, Koval 2, the rest of the original team 3 — and
 *    alphabetically by surname within the same number;
 * 2. then members without one (empty or 0: the ones editors add) in the order they were added, the newest last.
 * Returns a new array; the input stays as it is.
 */
export function sortTeam<T extends Ordered>(members: readonly T[], locale: Locale): T[] {
  const collator = new Intl.Collator(locale, { sensitivity: 'base' });
  const bySurname = (a: T, b: T) =>
    collator.compare(surname(a.name, locale), surname(b.name, locale)) || collator.compare(a.name, b.name);
  const placed = members.filter(hasPlace).toSorted((a, b) => (a.order ?? 0) - (b.order ?? 0) || bySurname(a, b));
  const added = members.filter((m) => !hasPlace(m)).toSorted((a, b) => addedAt(a) - addedAt(b));
  return [...placed, ...added];
}
