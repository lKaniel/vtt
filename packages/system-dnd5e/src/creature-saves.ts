import { abilityMod } from './creature-math.ts';
import type { Creature } from './creature.ts';
import type { FeatureSheet } from './classes.ts';
import type { Monster } from './monster-schema.ts';
import type { Class } from './spell-schema.ts';
import { ABILITIES, type Abilities, type Ability, type Stats } from './stats-schema.ts';

// Saving throws: proficient ones come from the class (or the stat block) and
// features like Slippery Mind; the sheet's `stats.saves` sets any ability
// over them, to none, proficient or expertise (twice the bonus).

/** Creature type (characters are humanoid) and saving throws, proficient ones from the class or stat block, then the sheet. */
export function kindAndSaves(
  monster: Monster | undefined,
  cls: Class | undefined,
  { abilities, proficiency }: { abilities: Abilities; proficiency: number },
  {
    features = [],
    set = {},
  }: { features?: readonly Pick<FeatureSheet, 'saveProficiencies'>[]; set?: NonNullable<Stats['saves']> },
): Pick<Creature, 'type' | 'saves' | 'proficientSaves' | 'expertSaves'> {
  const learned = features.flatMap((f) => f.saveProficiencies ?? []);
  const given = new Set([...(cls?.saves ?? monster?.saves ?? []), ...learned]);
  const level = (a: Ability) => set[a] ?? (given.has(a) ? 1 : 0);
  const proficient = [...given, ...ABILITIES.filter((a) => !given.has(a))].filter((a) => level(a) > 0);
  const expert = ABILITIES.filter((a) => level(a) === 2);
  return {
    type: monster?.type ?? 'humanoid',
    saves: Object.fromEntries(ABILITIES.map((a) => [a, abilityMod(abilities[a]) + level(a) * proficiency])) as Record<
      Ability,
      number
    >,
    proficientSaves: proficient,
    ...(expert.length > 0 && { expertSaves: expert }),
  };
}
