import { freeId, slugify } from '@vtt/core';
import {
  type Class,
  ClassSchema,
  type Item,
  ItemSchema,
  type LevelTable,
  type Spell,
  SpellSchema,
} from '@vtt/system-dnd5e';

// The GM's homebrew class editor: level tables written as text, a class to
// start from, and the options a character of the class still has to pick.

/** "1: 4, 5: 10": at level 1 it is 4, from level 5 it is 10. */
export function levelTableText(table: LevelTable | undefined): string {
  return (table ?? []).map(([level, value]) => `${level}: ${value}`).join(', ');
}

/** Reads "1: 4, 5: 10" back, sorted by level; pieces that aren't "level: number" (1-20) are dropped. */
export function parseLevelTable(text: string): LevelTable {
  const rows = text.split(',').flatMap((part): [number, number][] => {
    const [level, value] = part.split(':').map((s) => Number(s.trim()));
    const ok = Number.isInteger(level) && level! >= 1 && level! <= 20 && Number.isInteger(value);
    return ok && part.includes(':') ? [[level!, value!]] : [];
  });
  return rows.sort((a, b) => a[0] - b[0]);
}

/** A new homebrew class document's fields. */
export function blankClass(id: string, name: string): Class & { id: string; kind: 'class' } {
  return { id, kind: 'class', name, hitDie: 8, saves: [], features: [] };
}

export const withAt = <T>(list: readonly T[], i: number, value: T): T[] => list.map((x, j) => (j === i ? value : x));
export const withoutAt = <T>(list: readonly T[], i: number): T[] => list.filter((_, j) => j !== i);

/** A homebrew document as a class to edit; what the rules can't read starts over from a blank class. */
export function classOfDoc(doc: { id: string; name?: unknown } & Record<string, unknown>): Class {
  const parsed = ClassSchema.safeParse(doc);
  if (parsed.success) return parsed.data;
  return blankClass(doc.id, typeof doc.name === 'string' ? doc.name : doc.id);
}

const OPTIONAL = ['spellcasting', 'scales', 'choices', 'subclassLevel', 'subclasses', 'multiclass'] as const;

/** The edited class as one patch of its document: fields it no longer has are removed. */
export function classPatch(draft: Class): Record<string, unknown> {
  const { id: _id, ...fields } = draft;
  const removed = Object.fromEntries(OPTIONAL.filter((k) => fields[k] === undefined).map((k) => [k, null]));
  return { ...fields, ...removed };
}

/** An id for a new row named `name`, free among `list`'s. */
export function freshId(name: string, list: readonly { id: string }[]): string {
  return freeId(slugify(name) || 'item', (id) => list.some((x) => x.id === id), { bare: true });
}

/** A new homebrew spell document's fields: a 1st-level action spell at 60 ft. */
export function blankSpell(id: string, name: string): Spell & { kind: 'spell' } {
  return {
    ...SpellSchema.parse({ id, name, level: 1, school: 'evocation', castingTime: 'action', range: 60 }),
    kind: 'spell',
  };
}

/** A homebrew document's spell, or a blank one named like it when it doesn't read as one. */
export function spellOfDoc(doc: { id: string; name?: unknown } & Record<string, unknown>): Spell {
  const parsed = SpellSchema.safeParse(doc);
  if (parsed.success) return parsed.data;
  return blankSpell(doc.id, typeof doc.name === 'string' ? doc.name : doc.id);
}

/** Fields of a document that aren't the spell's: its id, kind, ownership and the store's own. */
const DOC_FIELDS = new Set(['id', 'kind', 'type', 'rev', 'ownership', 'folder', 'sort']);

/** The edited spell as one patch of its document: fields it no longer has are removed (null). */
export function spellPatch(doc: Record<string, unknown>, spell: Spell): Record<string, unknown> {
  const { id: _id, ...rest } = spell;
  const fields: Record<string, unknown> = rest;
  const gone = Object.keys(doc).filter((k) => !DOC_FIELDS.has(k) && fields[k] === undefined);
  const kept = Object.entries(fields).filter(([, v]) => v !== undefined);
  return { ...Object.fromEntries(kept), ...Object.fromEntries(gone.map((k) => [k, null])) };
}

/** A new homebrew item document: plain gear, its own fields under `item` (homebrew.ts). */
export function blankItem(id: string, name: string): { id: string; kind: 'item'; name: string; item: Partial<Item> } {
  return { id, kind: 'item', name, item: { type: 'gear', weight: 0 } };
}

/** A homebrew document's item, or blank gear named like it when it doesn't read as one. */
export function itemOfDoc(doc: { id: string; name?: unknown } & Record<string, unknown>): Item {
  const name = typeof doc.name === 'string' ? doc.name : doc.id;
  const fields = doc.item && typeof doc.item === 'object' ? doc.item : {};
  const parsed = ItemSchema.safeParse({ ...fields, id: doc.id, name });
  return parsed.success ? parsed.data : ItemSchema.parse({ id: doc.id, name, type: 'gear' });
}

/** The edited item as one patch of its document: its name, and the rest as the whole new `item`. */
export function itemPatch(item: Item): { name: string; item: Record<string, unknown> } {
  const { id: _id, name, ...fields } = item;
  return { name, item: fields };
}

/**
 * Something made on a sheet as a new homebrew document of the game's
 * compendium, under an id from its name that `taken` doesn't hold.
 */
export function homebrewFrom(
  kind: 'item' | 'spell',
  entry: Item | Spell,
  taken: (id: string) => boolean,
): { id: string; kind: string; name: string } & Record<string, unknown> {
  const id = freeId(slugify(entry.name) || kind, taken, { bare: true });
  if (kind === 'spell') return { ...entry, id, kind };
  return { id, kind, name: entry.name, item: itemPatch(entry as Item).item };
}
