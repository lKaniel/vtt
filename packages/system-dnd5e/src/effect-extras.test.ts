import { describe, expect, it } from 'vitest';
import { srdFor } from './content.ts';
import { resolveCreature } from './creature.ts';
import { attackModifiers } from './effects.ts';
import type { Effect } from './spell-schema.ts';
import { type Token, TokenSchema } from './token-schema.ts';

// Effects that hold a creature down, make it easier or harder to hit, or
// strip a resistance: earthbind, blade ward, elemental bane.

const token = (id: string, data: object = {}) =>
  TokenSchema.parse({ id, name: id, x: 50, y: 50, stats: { level: 1, abilities: { dex: 14 } }, ...data });
const sheet = (t: Token) => resolveCreature(t, srdFor('2014'))!;
const withEffects = (id: string, data: object, ...effects: Partial<Effect>[]) =>
  token(id, { ...data, effects: effects.map((e, i) => ({ id: `e${i}`, name: 'E', ...e })) });

describe('effects on the creature attacked', () => {
  it('adds its dice to every attack against the bearer', () => {
    const ward = withEffects('t', {}, { attackedBonus: '-1d4' });
    const a = token('a');
    const mods = attackModifiers({ token: a, sheet: sheet(a) }, { token: ward, sheet: sheet(ward) }, { within5: true });
    expect(mods.bonus).toEqual(['-1d4']);
  });

  it('keeps the attacker its own dice too', () => {
    const blessed = withEffects('a', {}, { attackBonus: '1d4' });
    const ward = withEffects('t', {}, { attackedBonus: '-1d4' });
    const mods = attackModifiers(
      { token: blessed, sheet: sheet(blessed) },
      { token: ward, sheet: sheet(ward) },
      { within5: true },
    );
    expect(mods.bonus).toEqual(['1d4', '-1d4']);
  });
});

describe('grounded and lost resistances', () => {
  it('takes away flying, from spells and from its stat block', () => {
    const flier = withEffects('f', {}, { speeds: { fly: 60, hover: true } });
    expect(sheet(flier).speeds).toMatchObject({ fly: 60, hover: true });
    const bound = withEffects('f', {}, { speeds: { fly: 60, hover: true } }, { grounded: true });
    expect(sheet(bound).speeds?.fly).toBeUndefined();
    expect(sheet(bound).speeds?.hover).toBeUndefined();
    const harpy = withEffects('h', { stats: undefined, monster: 'harpy' }, { grounded: true });
    expect(sheet(harpy).speeds?.fly).toBeUndefined();
  });

  it('drops the resistances it names', () => {
    const warded = withEffects('w', {}, { resistances: ['fire', 'cold'] });
    expect(sheet(warded).resistances).toEqual(['fire', 'cold']);
    const baned = withEffects('w', {}, { resistances: ['fire', 'cold'] }, { loses: ['fire'] });
    expect(sheet(baned).resistances).toEqual(['cold']);
  });
});
