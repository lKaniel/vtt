import type { Creature } from './creature.ts';
import { changed, changesTo } from './effect-changes.ts';
import type { Attack } from './stats-schema.ts';
import { plusDamage } from './worn-items.ts';

// Effect changes worked into the finished sheet after everything else:
// spell attacks and save DCs, and the damage of weapon attacks (an item's
// "+2 to melee damage", a ring's "+1 spell save DC").

/** The creature with its effects' changes to spells and weapon damage. */
export function withSpellAndDamageChanges(c: Creature): Creature {
  const effects = c.effects;
  const caster = c.caster && {
    ...c.caster,
    attack: changed(c.caster.attack, effects, 'spellAttack'),
    dc: changed(c.caster.dc, effects, 'spellDc'),
  };
  const touched = ['damage.all', 'damage.melee', 'damage.ranged'] as const;
  const anyDamage = touched.some((key) => changesTo(effects, key).length);
  return {
    ...c,
    ...(caster && { caster }),
    ...(anyDamage && { attacks: c.attacks.map((a) => withDamageChange(a, c)) }),
  };
}

/** A weapon attack's first damage after changes to all weapon damage and to its kind's (melee or ranged). */
function withDamageChange(a: Attack, c: Creature): Attack {
  if (!a.weapon) return a;
  const [first, ...rest] = a.damage;
  const plus = changed(changed(0, c.effects, 'damage.all'), c.effects, `damage.${a.kind}`);
  if (!first || !plus) return a;
  return { ...a, damage: [{ ...first, dice: plusDamage(first.dice, plus) }, ...rest] };
}
