import type { Effect } from './spell-schema.ts';

// What the extra effect fields (effect-extra-schema.ts) do to a sheet.

type Speeds = { fly?: number; swim?: number; climb?: number; hover?: boolean } | undefined;

/** Its speeds with flying and hovering gone when an effect grounds it. */
export function groundedSpeeds(speeds: Speeds, effects: readonly Effect[]): Speeds {
  if (!speeds || !effects.some((e) => e.grounded)) return speeds;
  const { fly: _fly, hover: _hover, ...rest } = speeds;
  return Object.keys(rest).length ? rest : undefined;
}

/** Its resistances less those an effect takes away. */
export function keptResistances<T extends string>(list: readonly T[], effects: readonly Effect[]): T[] {
  const lost = new Set<string>(effects.flatMap((e) => e.loses ?? []));
  return list.filter((r) => !lost.has(r));
}

/** Dice added to attacks against the bearer. */
export const attackedBonus = (effects: readonly Effect[]): string[] =>
  effects.flatMap((e) => (e.attackedBonus ? [e.attackedBonus] : []));
