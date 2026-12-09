/**
 * Client, 09.12.2026: «Послуги/Надання впевненості додайте: в тому числі надаємо послуги з перевірки виконання
 * інвесторами вимог Спеціального інвестиційного договору (СІД)». The texts come from the seed: in Ukrainian a new item
 * of the old site's «Інші надання впевненості» list (old-site/uk.ts), in English the description's paragraph
 * (content/en.ts; the English old site had no such list, so its description shipped empty). Each language is written
 * only where the database still holds the shipped description, so an editor's own wording stays.
 */
import * as legacy from '../legacy';
import { CONTENT, LOCALES, SVC, save, type Strapi } from './shared';

type Locale = (typeof LOCALES)[number];
type BlockNode = { type: string; text?: string; children?: BlockNode[] };

const SLUG = 'nadannia-vpevnenosti';

/** The shipped last item of the Ukrainian list, ending in a full stop; the new item goes right after it. */
export const SHIPPED_LAST_ITEM = 'підтвердження звіту про корпоративне управління чи звіту про управління.';

const MENTIONS_SID = /СІД|\bSIA\b/;

const blockText = (node: BlockNode): string => node.text ?? (node.children ?? []).map(blockText).join('');

/** The seed's СІД list item and the item before it (the shipped last item, now ending in a semicolon). */
function seedSidItems(): { neighbour: BlockNode; sid: BlockNode } {
  const list = (legacy.LEGACY.uk.serviceExtras[SLUG] as BlockNode[]).find((b) => b.type === 'list');
  const items = list?.children ?? [];
  const at = items.findIndex((item) => MENTIONS_SID.test(blockText(item)));
  if (at < 1) throw new Error(`no СІД item after another item in the seed's «${SLUG}» list`);
  return { neighbour: items[at - 1], sid: items[at] };
}

/** The description with the shipped last item swapped for the seed's two items; null when that item is gone. */
function withSidItem(description: BlockNode[]): BlockNode[] | null {
  const { neighbour, sid } = seedSidItems();
  let found = false;
  const next = description.map((block) => {
    if (block.type !== 'list' || !block.children) return block;
    const children = block.children.flatMap((item) => {
      if (blockText(item) !== SHIPPED_LAST_ITEM) return [item];
      found = true;
      return [neighbour, sid];
    });
    return { ...block, children };
  });
  return found ? next : null;
}

/** The seed's description when the shipped one (empty) is still there; null when an editor wrote one. */
function seedDescriptionIfEmpty(description: BlockNode[]): BlockNode[] | null {
  const seed = (CONTENT.en.services[SLUG].body ?? []) as BlockNode[];
  return description.length === 0 && seed.length > 0 ? seed : null;
}

const NEXT_DESCRIPTION: Record<Locale, { next: (description: BlockNode[]) => BlockNode[] | null; note: string }> = {
  uk: { next: withSidItem, note: 'uk: СІД item added to «Інші надання впевненості»' },
  en: { next: seedDescriptionIfEmpty, note: 'en: SIA sentence added to the description' },
};

export async function assuranceSid(strapi: Strapi): Promise<string[]> {
  const notes: string[] = [];
  for (const locale of LOCALES) {
    const doc = await strapi.documents(SVC).findFirst({ filters: { slug: SLUG }, locale } as any);
    const description = (doc?.description ?? []) as BlockNode[];
    if (!doc || MENTIONS_SID.test(JSON.stringify(description))) continue;
    const { next, note } = NEXT_DESCRIPTION[locale];
    const fresh = next(description);
    if (!fresh) continue;
    await save(strapi, SVC, doc.documentId, locale, { description: fresh });
    notes.push(note);
  }
  return notes.length ? notes : ['nothing to change'];
}
