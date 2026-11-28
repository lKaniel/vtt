import { describe, expect, it } from 'vitest';
import {
  changeText,
  checkBonus,
  EffectChangeSchema,
  passiveScore,
  resolveCreature,
  srdFor,
  TokenSchema,
} from './index.ts';

// What an item's (or any effect's) changes do to checks, spells and damage:
// Mai's hat, +1 to Intimidation and -1 to Performance while worn.

const token = (data: object) =>
  TokenSchema.parse({
    id: 't',
    name: 'Mai',
    x: 50,
    y: 50,
    stats: { level: 5, abilities: { str: 14, wis: 12, cha: 14, int: 16 }, skills: ['intimidation'] },
    ...data,
  });
const sheetOf = (t: ReturnType<typeof token>) => resolveCreature(t, srdFor('2014'))!;
const withChanges = (changes: object[], extra: object = {}) =>
  token({ effects: [{ id: 'e', name: 'E', changes }], ...extra });

const hat = (equipped: boolean) =>
  token({
    own: {
      items: [
        {
          id: 'mai-hat',
          name: "Mai's hat",
          type: 'gear',
          effect: {
            changes: [
              { key: 'skills.intimidation', value: 1 },
              { key: 'skills.performance', value: -1 },
            ],
          },
        },
      ],
    },
    inventory: [{ item: 'mai-hat', equipped }],
  });

describe('changes to checks', () => {
  it('a worn hat adds to one skill and takes from another; off, it does nothing', () => {
    const worn = hat(true);
    const off = hat(false);
    const bonus = (t: ReturnType<typeof token>, skill: string) => checkBonus(t, sheetOf(t), { ability: 'cha', skill });
    expect(bonus(worn, 'intimidation')).toBe(bonus(off, 'intimidation') + 1);
    expect(bonus(worn, 'performance')).toBe(bonus(off, 'performance') - 1);
    expect(bonus(worn, 'persuasion')).toBe(bonus(off, 'persuasion'));
  });

  it('all skills, one ability check, all checks, and passive scores follow', () => {
    const plain = token({});
    const changed = withChanges([
      { key: 'skills.all', value: 2 },
      { key: 'checks.wis', value: 1 },
      { key: 'checks.all', value: 1 },
    ]);
    const b = (t: ReturnType<typeof token>, ability: 'wis' | 'str', skill?: string) =>
      checkBonus(t, sheetOf(t), { ability, skill });
    expect(b(changed, 'wis', 'perception')).toBe(b(plain, 'wis', 'perception') + 4);
    expect(b(changed, 'wis')).toBe(b(plain, 'wis') + 2);
    expect(b(changed, 'str')).toBe(b(plain, 'str') + 1);
    expect(b(changed, 'wis', 'perception')).toBe(passiveScore(changed, sheetOf(changed), 'perception') - 10);
    expect(checkBonus(changed, sheetOf(changed), { ability: 'wis', save: true })).toBe(sheetOf(plain).saves.wis);
  });

  it('a campaign skill takes changes by its own id', () => {
    const changed = withChanges([{ key: 'skills.psychic-resistance', value: 2 }], {
      stats: { level: 1, skillValues: { 'psychic-resistance': 3 } },
    });
    expect(checkBonus(changed, sheetOf(changed), { ability: 'wis', skill: 'psychic-resistance', free: true })).toBe(5);
    expect(EffectChangeSchema.safeParse({ key: 'skills.Bad Id', value: 1 }).success).toBe(false);
  });
});

describe('changes to spells and damage', () => {
  it('raise spell attacks and save DCs', () => {
    const wizard = { stats: { class: 'wizard', level: 3, abilities: { int: 16 } } };
    const plain = sheetOf(token(wizard));
    const changed = sheetOf(
      withChanges(
        [
          { key: 'spellAttack', value: 1 },
          { key: 'spellDc', value: 2 },
        ],
        wizard,
      ),
    );
    expect(changed.caster!.attack).toBe(plain.caster!.attack + 1);
    expect(changed.caster!.dc).toBe(plain.caster!.dc + 2);
  });

  it('add to melee, ranged or all weapon damage', () => {
    const armed = {
      inventory: [
        { item: 'longsword', equipped: true },
        { item: 'shortbow', equipped: true },
      ],
    };
    const c = sheetOf(
      withChanges(
        [
          { key: 'damage.melee', value: 2 },
          { key: 'damage.all', value: 1 },
        ],
        armed,
      ),
    );
    const dice = (name: string) => c.attacks.find((a) => a.name === name)!.damage[0]!.dice;
    const plain = sheetOf(token(armed));
    const plainDice = (name: string) => plain.attacks.find((a) => a.name === name)!.damage[0]!.dice;
    expect(plainDice('Longsword')).toBe('1d8+2');
    expect(dice('Longsword')).toBe('1d8+5');
    expect(plainDice('Shortbow')).toBe('1d6');
    expect(dice('Shortbow')).toBe('1d6+1');
  });

  it('read as a few words', () => {
    const t = (key: string, value: number) => changeText(EffectChangeSchema.parse({ key, value }));
    expect(t('skills.intimidation', 1)).toBe('Intimidation +1');
    expect(t('skills.all', 2)).toBe('All skills +2');
    expect(t('checks.wis', 1)).toBe('WIS checks +1');
    expect(t('checks.all', -1)).toBe('All checks -1');
    expect(t('spellDc', 1)).toBe('Spell save DC +1');
    expect(t('spellAttack', 1)).toBe('Spell attacks +1');
    expect(t('damage.melee', 2)).toBe('Melee damage +2');
    expect(t('damage.ranged', 2)).toBe('Ranged damage +2');
    expect(t('damage.all', 2)).toBe('Weapon damage +2');
  });
});

describe('an item’s own picture', () => {
  it('goes on the attack its weapon makes', () => {
    const t = token({
      own: {
        items: [
          {
            id: 'odd-blade',
            name: 'Odd blade',
            type: 'weapon',
            category: 'simple',
            kind: 'melee',
            damage: { dice: '1d6', type: 'slashing' },
            properties: [],
            img: '/assets/uploads/blade.png',
          },
        ],
      },
      inventory: [{ item: 'odd-blade', equipped: true }],
    });
    expect(sheetOf(t).attacks.find((a) => a.name === 'Odd blade')?.img).toBe('/assets/uploads/blade.png');
  });
});
