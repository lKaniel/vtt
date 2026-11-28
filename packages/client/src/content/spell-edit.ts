import type { Area, EffectTemplate, Spell } from '@vtt/system-dnd5e';

// The homemade spell editor's changes (ui/own/SpellForm.tsx), kept apart from
// the form so they can be tested: each gives back the whole spell, with empty
// fields left out so the schema's defaults stand.

type Upcast = NonNullable<Spell['upcast']>;
type Shape = Area['shape'];

/** A new area's size by shape, in feet: a fireball's radius, a cone of 15 ft, a 30 ft line. */
const SIZES: Record<Shape, number> = { sphere: 20, emanation: 10, cone: 15, cube: 10, line: 30 };

/** Whether a value says nothing: missing, blank, zero, false or an empty list. */
const empty = (v: unknown) => v === undefined || v === '' || v === 0 || v === false || (Array.isArray(v) && !v.length);

/** The object without its empty fields, or undefined when none are left. */
function compact<T extends object>(o: T): T | undefined {
  const kept = Object.entries(o).filter(([, v]) => !empty(v));
  return kept.length ? (Object.fromEntries(kept) as T) : undefined;
}

/** The spell with `key` set, or taken away when `value` is undefined. */
function put<K extends keyof Spell>(spell: Spell, key: K, value: Spell[K] | undefined): Spell {
  const rest = Object.entries(spell).filter(([k]) => k !== key);
  return Object.fromEntries(value === undefined ? rest : [...rest, [key, value]]) as Spell;
}

/**
 * The spell's area changed: a new shape starts at its usual size, and no
 * shape takes the area away (and the lasting zone with it).
 */
export function setArea(spell: Spell, patch: Partial<Area> & { shape?: Shape }): Spell {
  if ('shape' in patch && !patch.shape) return put(put(spell, 'area', undefined), 'zone', undefined);
  const shape = patch.shape ?? spell.area?.shape;
  if (!shape) return spell;
  const fresh = patch.shape && patch.shape !== spell.area?.shape;
  const base: Area = fresh ? { shape, size: SIZES[shape], width: 5 } : spell.area!;
  return put(spell, 'area', { ...base, ...patch, shape });
}

/** The area stays on the map and hits who starts a turn in it or walks in (moonbeam); `onCast` false skips the first hit. */
export function setZone(spell: Spell, on: boolean, patch: { onCast?: boolean } = {}): Spell {
  if (!on) return put(spell, 'zone', undefined);
  return put(spell, 'zone', { onCast: true, ...spell.zone, ...patch });
}

/** The landing select's value: `attack-melee`, `save-dex`, or '' for no roll. */
export function landingOf(spell: Spell): string {
  if (spell.attack) return `attack-${spell.attack}`;
  return spell.save ? `save-${spell.save.ability}` : '';
}

/** How the spell lands; a save keeps what a success does (half damage for a new one). */
export function setLanding(spell: Spell, value: string): Spell {
  const bare = put(put(spell, 'attack', undefined), 'save', undefined);
  if (value.startsWith('attack-')) return put(bare, 'attack', value.slice(7) as Spell['attack']);
  if (!value.startsWith('save-')) return bare;
  const ability = value.slice(5) as NonNullable<Spell['save']>['ability'];
  return put(bare, 'save', { onSave: 'half', onCast: true, ...spell.save, ability });
}

/** What a higher slot adds, per level above the spell's; empty fields are dropped. */
export function setUpcast(spell: Spell, patch: Partial<Upcast>): Spell {
  return put(spell, 'upcast', compact({ ...spell.upcast, ...patch }));
}

/** What the spell leaves on each creature it lands on; an effect with nothing in it is dropped. */
export function setEffect(spell: Spell, patch: Partial<EffectTemplate>): Spell {
  return put(spell, 'effect', compact({ ...spell.effect, ...patch }));
}

/** The list with `value` in it or out of it. */
export function toggleIn<T>(list: readonly T[], value: T, on: boolean): T[] {
  if (!on) return list.filter((x) => x !== value);
  return list.includes(value) ? [...list] : [...list, value];
}
