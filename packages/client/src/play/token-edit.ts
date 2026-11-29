import { type Ability, type DamageType, DamageTypeSchema, fitScore, omitKey, type Stats } from '@vtt/system-dnd5e';
import { type Level, type Ownership, withLevel } from '@vtt/shared';

// The GM's token editor works on a draft copy of the token; these helpers
// keep the draft tidy and turn it into the patch the server applies.

type Draft = Record<string, unknown> & { stats?: Stats };

/** Fields the server adds to what it sends; never edited. */
const DERIVED = new Set(['sheet', 'health']);

/** The fields of `after` that differ from `before`; cleared ones are null. */
export function tokenPatch(before: Record<string, unknown>, after: Record<string, unknown>): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (DERIVED.has(key) || JSON.stringify(before[key]) === JSON.stringify(after[key])) continue;
    patch[key] = after[key] === undefined ? null : after[key];
  }
  return patch;
}

/** `obj` with `key` set, or removed when the value is empty. */
function withField<T extends object>(obj: T, key: string, value: unknown): T {
  const empty = value === undefined || value === '' || (Array.isArray(value) && value.length === 0);
  return empty ? omitKey(obj, key) : { ...obj, [key]: value };
}

/**
 * The draft with `player`'s level set, or everyone's when `player` is
 * "default"; ownership that says no more than "everyone sees it" goes away.
 */
export function setOwnership<D extends { ownership?: Ownership }>(draft: D, player: string, level: Level): D {
  const ownership =
    player === 'default' ? { ...(draft.ownership ?? {}), default: level } : withLevel(draft.ownership, player, level);
  const plain = Object.keys(ownership).length === 1 && ownership.default === 'limited';
  return withField(draft, 'ownership', plain ? undefined : ownership);
}

/** The draft with one `stats` field set or cleared; an empty `stats` goes away. */
export function setStat<D extends Draft>(draft: D, key: keyof Stats, value: unknown): D {
  const stats = withField(draft.stats ?? {}, key, value);
  return withField(draft, 'stats', Object.keys(stats).length ? stats : undefined);
}

/** A skill on the sheet: untrained, then proficient, then expertise, then untrained again. */
export function cycleSkill<D extends Draft>(draft: D, skill: string): D {
  const skills = draft.stats?.skills ?? [];
  const expertise = draft.stats?.expertise ?? [];
  const orNone = (list: string[]) => (list.length ? list : undefined);
  if (!skills.includes(skill)) return setStat(draft, 'skills', [...skills, skill]);
  if (!expertise.includes(skill)) return setStat(draft, 'expertise', [...expertise, skill]);
  const dropped = setStat(draft, 'skills', orNone(skills.filter((s) => s !== skill)));
  return setStat(dropped, 'expertise', orNone(expertise.filter((s) => s !== skill)));
}

/** A saving throw on the sheet, from the level it shows now: none, then proficient, then expertise, then none again. */
export function cycleSave<D extends Draft>(draft: D, ability: Ability, shown: 0 | 1 | 2): D {
  const next = ((shown + 1) % 3) as 0 | 1 | 2;
  return setStat(draft, 'saves', { ...draft.stats?.saves, [ability]: next });
}

/** A free campaign skill's typed bonus (`stats.skillValues`); 0 removes it. */
export function setSkillValue<D extends Draft>(draft: D, skill: string, value: number): D {
  const { [skill]: _old, ...rest } = draft.stats?.skillValues ?? {};
  const values = value ? { ...rest, [skill]: value } : rest;
  return setStat(draft, 'skillValues', Object.keys(values).length ? values : undefined);
}

/** A character's own ability for a campaign skill (`stats.skillAbilities`); the skill's `usual` one takes the pick away. */
export function setSkillAbility<D extends Draft>(draft: D, skill: string, ability: Ability | 'none', usual: string): D {
  const { [skill]: _old, ...rest } = draft.stats?.skillAbilities ?? {};
  const picks = ability === usual ? rest : { ...rest, [skill]: ability };
  return setStat(draft, 'skillAbilities', Object.keys(picks).length ? picks : undefined);
}

export interface ClassRow {
  class: string;
  level: number;
  subclass?: string;
}

/** The creature's classes as editable rows: its `classes`, or its one class and level. */
export function classRows(draft: Draft): ClassRow[] {
  const stats = draft.stats;
  if (stats?.classes) return stats.classes.map((c) => ({ ...c }));
  return stats?.class ? [{ class: stats.class, level: stats.level ?? 1 }] : [];
}

/** One class is written as `class` and `level`, several (or one with a subclass) as `classes`. */
export function setClasses<D extends Draft>(draft: D, rows: readonly ClassRow[]): D {
  const cleared = setStat(setStat(setStat(draft, 'classes', undefined), 'class', undefined), 'level', undefined);
  const [only] = rows;
  if (rows.length > 1 || only?.subclass) return setStat(cleared, 'classes', [...rows]);
  return only ? setStat(setStat(cleared, 'class', only.class), 'level', only.level) : cleared;
}

/** Picks a class option ("class/feature") the character didn't have, or drops one it had. */
export function toggleFeature<D extends Draft>(draft: D, ref: string): D {
  const now = draft.stats?.features ?? [];
  const next = now.includes(ref) ? now.filter((f) => f !== ref) : [...now, ref];
  return setStat(draft, 'features', next.length ? next : undefined);
}

export function setAbility<D extends Draft>(draft: D, ability: Ability, score: number | undefined): D {
  const abilities = withField(draft.stats?.abilities ?? {}, ability, score === undefined ? undefined : fitScore(score));
  return setStat(draft, 'abilities', Object.keys(abilities).length ? abilities : undefined);
}

/** "fire, cold" → ['fire', 'cold'], dropping anything that isn't a damage type. */
export function parseList(text: string): DamageType[] {
  return text
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is DamageType => DamageTypeSchema.safeParse(s).success);
}

export const listText = (list: readonly string[] | undefined) => (list ?? []).join(', ');
