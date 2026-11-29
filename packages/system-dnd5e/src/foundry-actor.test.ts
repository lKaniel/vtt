import { describe, expect, it } from 'vitest';
import { foundryDelta, foundryHomebrew, foundrySheet, foundrySheets } from './foundry-actor.ts';
import { byName } from './foundry-gear.ts';
import { srdFor } from './content.ts';
import { homebrewIssues } from './homebrew.ts';
import { ActorSchema } from './token-schema.ts';

// Foundry's dnd5e system data (v3 to v5 field names; older ones where they differ).

/** Foundry's ability block for scores in STR, DEX, CON, INT, WIS, CHA order. */
const abilities = (...scores: number[]) =>
  Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((a, i) => [a, { value: scores[i] }]));

const goblin = {
  name: 'Goblin',
  type: 'npc',
  system: {
    abilities: abilities(8, 14, 10, 10, 8, 8),
    attributes: { hp: { value: 4, max: 7 }, ac: { flat: 15, calc: 'natural' }, movement: { walk: 30 } },
    details: { cr: 0.25 },
    traits: { size: 'sm' },
  },
  items: [{ name: 'Scimitar', type: 'weapon', system: {} }],
};

const sheet = (data: unknown, rules: '2014' | '2024' = '2014') => foundrySheet(data, { rules });

describe('foundrySheet', () => {
  it('uses the SRD stat block of a monster it has, keeping its wounds', () => {
    expect(sheet(goblin)).toEqual({ sheet: { monster: 'goblin', hp: 4 }, skipped: [] });
  });

  it('keeps the saving throws a monster we do not have is proficient in', () => {
    const scores = abilities(8, 14, 10, 10, 8, 8);
    const system = {
      ...goblin.system,
      abilities: { ...scores, dex: { value: 14, proficient: 1 }, wis: { value: 8, proficient: 2 } },
    };
    const { sheet: s } = sheet({ ...goblin, name: 'Grik the Wary', system });
    expect(s.stats).toMatchObject({ saves: { dex: 1, wis: 2 } });
  });

  it('reads a monster we do not have from its numbers, attacks from its weapons', () => {
    const grik = {
      ...goblin,
      name: 'Grik the Cruel',
      system: {
        ...goblin.system,
        attributes: {
          ...goblin.system.attributes,
          hp: { value: 21, max: 21 },
          senses: { darkvision: 60 },
          movement: { walk: 40 },
        },
        details: { cr: 5 },
        traits: { size: 'lg', dr: { value: ['fire', 'nonsense'] } },
      },
      items: [
        {
          name: 'Cruel Cleaver',
          type: 'weapon',
          system: {
            type: { value: 'martialM' },
            damage: { base: { number: 2, denomination: 6, types: ['slashing'] } },
            properties: ['hvy'],
            attack: { bonus: '1' },
          },
        },
        {
          name: 'Old Bow',
          type: 'weapon',
          system: {
            actionType: 'rwak',
            damage: { parts: [['1d8 + @mod', 'piercing']] },
            range: { value: 80, long: 320 },
          },
        },
        {
          name: 'Pack Tactics',
          type: 'feat',
          system: { description: { value: '<p>Advantage with <b>allies</b>.</p>' } },
        },
      ],
    };
    const { sheet: s, skipped } = sheet(grik);
    expect(s).toEqual({
      size: 2,
      speed: 40,
      darkvision: 60,
      stats: {
        abilities: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
        maxHp: 21,
        ac: 15,
        proficiency: 3,
        resistances: ['fire'],
        attacks: [
          { name: 'Cruel Cleaver', kind: 'melee', toHit: 3, reach: 5, damage: [{ dice: '2d6-1', type: 'slashing' }] },
          {
            name: 'Old Bow',
            kind: 'ranged',
            toHit: 5,
            range: [80, 320],
            damage: [{ dice: '1d8+2', type: 'piercing' }],
          },
        ],
      },
      own: {
        features: [{ id: 'pack-tactics', name: 'Pack Tactics', level: 1, description: 'Advantage with allies.' }],
      },
    });
    expect(skipped).toEqual([]);
    expect(ActorSchema.safeParse({ id: 'grik', name: 'Grik', ...s }).success).toBe(true);
  });

  it('builds a character from its classes, gear and spells, matching the SRD by name', () => {
    const mira = {
      name: 'Mira',
      type: 'character',
      system: {
        abilities: abilities(10, 14, 14, 17, 12, 8),
        details: { originalClass: 'w1' },
        attributes: {
          hp: { value: 20, max: 20, temp: 3 },
          ac: { calc: 'default' },
          senses: { ranges: { darkvision: 60 } },
        },
        skills: { arc: { value: 1 }, ste: { value: 0 }, prc: { proficient: 2 } },
        traits: { size: 'med' },
      },
      items: [
        { _id: 'f1', name: 'Fighter', type: 'class', system: { levels: 1, identifier: 'fighter' } },
        { _id: 'w1', name: 'Wizard', type: 'class', system: { levels: 3, identifier: 'wizard' } },
        { name: 'School of Evocation', type: 'subclass', system: { classIdentifier: 'wizard' } },
        { name: 'Dagger', type: 'weapon', system: { equipped: true, quantity: 2 } },
        { name: 'Leather Armor', type: 'equipment', system: { equipped: true } },
        { name: 'Crossbow, light', type: 'weapon', system: {} },
        { name: 'Potion of Healing', type: 'consumable', system: { quantity: 3 } },
        { name: 'Lucky Coin', type: 'loot', system: { weight: { value: 0.1 }, description: { value: 'Shiny.' } } },
        { name: 'Fire Bolt', type: 'spell', system: {} },
        { name: 'Shield', type: 'spell', system: {} },
        { name: 'Hunter’s Mark', type: 'spell', system: {} },
        { name: 'Glimmer of Amar', type: 'spell', system: {} },
        { name: 'Arcane Recovery', type: 'feat', system: { type: { value: 'class' } } },
        { name: 'Second Wind', type: 'feat', system: {} },
      ],
    };
    const { sheet: s, skipped } = sheet(mira);
    expect(s).toEqual({
      darkvision: 60,
      tempHp: 3,
      stats: {
        abilities: { str: 10, dex: 14, con: 14, int: 17, wis: 12, cha: 8 },
        maxHp: 20,
        classes: [
          { class: 'wizard', level: 3, subclass: 'school-of-evocation' },
          { class: 'fighter', level: 1 },
        ],
        skills: ['arcana', 'perception'],
        spells: ['fire-bolt', 'shield', 'hunters-mark'],
      },
      inventory: [
        { item: 'dagger', equipped: true, qty: 2 },
        { item: 'leather', equipped: true },
        { item: 'light-crossbow' },
        { item: 'potion-of-healing', qty: 3 },
        { item: 'lucky-coin' },
      ],
      own: {
        items: [{ type: 'gear', id: 'lucky-coin', name: 'Lucky Coin', weight: 0.1, description: 'Shiny.' }],
        spells: [expect.objectContaining({ id: 'glimmer-of-amar', name: 'Glimmer of Amar', automated: false })],
      },
    });
    expect(skipped).toEqual([]);
    expect(ActorSchema.safeParse({ id: 'mira', name: 'Mira', ...s }).success).toBe(true);
  });

  it('keeps where a character stands: coins, spent slots and hit dice, exhaustion, death saves, bags, effects', () => {
    const worn = {
      name: 'Tamsin',
      type: 'character',
      system: {
        abilities: abilities(10, 10, 10, 10, 10, 10),
        currency: { gp: 12, sp: 0, cp: 7 },
        attributes: { hp: { value: 0, max: 10 }, exhaustion: 2, death: { success: 1, failure: 2 } },
        spells: { spell1: { value: 1, max: 4 }, spell2: { value: 2, max: 2 }, spell3: { value: 0, max: 1 } },
      },
      items: [
        { _id: 'c1', name: 'Wizard', type: 'class', system: { levels: 5, hd: { spent: 2 } } },
        { _id: 'b1', name: 'Backpack', type: 'container', system: {} },
        { _id: 'r1', name: 'Rope', type: 'loot', system: { container: 'b1' } },
        { _id: 'p1', name: "Explorer's Pack", type: 'loot', system: {} },
        { _id: 't1', name: 'Torch', type: 'consumable', system: { container: 'p1' } },
        { _id: 's1', name: 'Satchel of Tricks', type: 'container', system: { capacity: { weight: { value: 5 } } } },
        { _id: 'd1', name: 'Dice', type: 'loot', system: { container: 's1' } },
        {
          _id: 'a1',
          name: 'Ring of Warmth',
          type: 'equipment',
          system: { equipped: true, attunement: 'required', attuned: true },
          effects: [{ name: 'Warm', changes: [{ key: 'system.traits.dr.value', value: 'cold', type: 'add' }] }],
        },
      ],
    };
    const { sheet: s } = sheet(worn);
    expect(s).toMatchObject({
      hp: 0,
      currency: { gp: 12, cp: 7 },
      exhaustion: 2,
      deathSaves: { successes: 1, failures: 2 },
      spent: { slots: [3, 0, 1], hitDice: 2 },
      effects: [{ id: 'warm', name: 'Warm', changes: [{ key: 'resistances', mode: 'add', value: 'cold' }] }],
    });
    expect(s.inventory).toEqual([
      { id: 'backpack', item: 'backpack' },
      { item: 'rope', in: 'backpack' },
      { item: 'explorers-pack' },
      { item: 'torch' },
      { id: 'satchel-of-tricks', item: 'satchel-of-tricks' },
      { item: 'dice', in: 'satchel-of-tricks' },
      { item: 'ring-of-warmth', equipped: true, attuned: true },
    ]);
    expect(ActorSchema.safeParse({ id: 'tamsin', name: 'Tamsin', ...s }).success).toBe(true);
  });

  it('knows what a character was trained in, and keeps its heroic inspiration', () => {
    const trained = {
      name: 'Pell',
      type: 'character',
      system: {
        abilities: abilities(10, 14, 10, 10, 10, 10),
        attributes: { inspiration: true },
        traits: { armorProf: { value: ['lgt'] }, languages: { value: ['common', 'elvish'] } },
        tools: { thief: { value: 1 } },
      },
      items: [{ name: 'Rogue', type: 'class', system: { levels: 3 } }],
    };
    const { sheet: s } = sheet(trained);
    expect(s.stats?.proficiencies).toEqual(['light-armor', 'thieves-tools', 'common', 'elvish']);
    expect(s.inspiration).toBe(true);
    expect(ActorSchema.safeParse({ id: 'pell', name: 'Pell', ...s }).success).toBe(true);
  });

  it('keeps one class as class and level, and names homebrew classes by their slug', () => {
    const hunter = {
      name: 'Vex',
      type: 'character',
      system: {},
      items: [{ name: 'Blood Hunter', type: 'class', system: { levels: 5 } }],
    };
    expect(sheet(hunter).sheet.stats).toMatchObject({ class: 'Blood Hunter', level: 5 });
    const multi = {
      ...hunter,
      items: [...hunter.items, { name: 'Artificer', type: 'class', system: { levels: 2 } }],
    };
    expect(sheet(multi).sheet.stats?.classes).toEqual([
      { class: 'blood-hunter', level: 5 },
      { class: 'artificer', level: 2 },
    ]);
  });

  it('reads 2024 content when the game plays 2024 rules', () => {
    expect(sheet({ ...goblin, name: 'Goblin Warrior' }, '2024').sheet.monster).toBe('goblin-warrior');
    expect(sheet({ ...goblin, name: 'Goblin Warrior' }, '2014').sheet.monster).toBeUndefined();
  });

  it('keeps the biography as paragraphs of text', () => {
    const bio = '<p>Born in <strong>Waterdeep</strong>.</p><p>Owes &amp; pays.<br>Always.</p>';
    const told = { ...goblin, type: 'character', system: { ...goblin.system, details: { biography: { value: bio } } } };
    expect(sheet(told).sheet.biography).toBe('Born in Waterdeep.\n\nOwes & pays.\nAlways.');
    expect(sheet(goblin).sheet).not.toHaveProperty('biography');
  });

  it('gives a vehicle or group nothing to play with', () => {
    expect(sheet({ name: 'Cart', type: 'vehicle', system: {} })).toEqual({
      sheet: {},
      skipped: [{ what: 'Sheets of a kind we have no match for', count: 1, examples: ['vehicle'] }],
    });
  });

  describe('species', () => {
    const hero = (race: object, rules: '2014' | '2024' = '2014') =>
      sheet(
        { name: 'Ash', type: 'character', system: { abilities: abilities(10, 10, 10, 10, 10, 16) }, items: [race] },
        rules,
      ).sheet.stats;

    it('reads the species from its race item, by identifier or name', () => {
      expect(hero({ name: 'Tiefling', type: 'race', system: {} })).toMatchObject({ species: 'tiefling' });
      expect(hero({ name: 'Elfo', type: 'race', system: { identifier: 'elf' } })).toMatchObject({ species: 'elf' });
    });

    it('reads a subrace or lineage as the species and its lineage', () => {
      expect(hero({ name: 'High Elf', type: 'race', system: {} })).toMatchObject({
        species: 'elf',
        lineage: 'high-elf',
      });
      expect(hero({ name: 'Wood Elf', type: 'race', system: {} }, '2024')).toMatchObject({
        species: 'elf',
        lineage: 'wood-elf',
      });
    });

    it('leaves out a species the book lacks', () => {
      expect(hero({ name: 'Tabaxi', type: 'race', system: {} })).not.toHaveProperty('species');
    });
  });
});

describe('an Item Piles actor', () => {
  it('is a pile of loot, or a merchant', () => {
    const pile = (type: string) => ({
      ...goblin,
      name: 'Chest',
      flags: { 'item-piles': { data: { enabled: true, type } } },
    });
    expect(sheet(pile('pile')).sheet.pile).toEqual({ kind: 'loot' });
    expect(sheet(pile('merchant')).sheet.pile).toEqual({ kind: 'merchant' });
    expect(sheet(goblin).sheet).not.toHaveProperty('pile');
  });
});

describe('foundryHomebrew', () => {
  it("makes the world's own items and spells homebrew, and leaves the SRD's to the Compendium", () => {
    const amulet = {
      name: 'Amulet of Dusk',
      type: 'equipment',
      system: { attunement: 'required', description: { value: '<p>Dark.</p>' } },
    };
    const doc = foundryHomebrew(amulet, 'amulet-of-dusk', '2014');
    expect(doc).toMatchObject({
      kind: 'item',
      id: 'amulet-of-dusk',
      name: 'Amulet of Dusk',
      item: { attunement: true },
    });
    const blade = {
      name: 'Dusk Blade',
      type: 'weapon',
      system: { type: { value: 'martialM' }, damage: { base: { number: 1, denomination: 8, types: ['slashing'] } } },
    };
    expect(homebrewIssues(foundryHomebrew(blade, 'dusk-blade', '2014'))).toEqual([]);
    expect(homebrewIssues(doc)).toEqual([]);
    const spell = foundryHomebrew({ name: 'Dusk Bolt', type: 'spell', system: { level: 1 } }, 'dusk-bolt', '2014');
    expect(spell).toMatchObject({ kind: 'spell', id: 'dusk-bolt', level: 1 });
    expect(homebrewIssues(spell)).toEqual([]);
    expect(foundryHomebrew({ name: 'Longsword', type: 'weapon' }, 'longsword', '2014')).toBeUndefined();
    expect(foundryHomebrew({ name: 'Disguise Self', type: 'spell' }, 'disguise-self', '2014')).toBeUndefined();
    expect(foundryHomebrew({ name: 'Tough', type: 'feat' }, 'tough', '2014')).toBeUndefined();
  });
});

describe('foundryDelta', () => {
  it("keeps an unlinked token's own hit points", () => {
    expect(foundryDelta({ system: { attributes: { hp: { value: 2 } } } })).toEqual({ hp: 2 });
    expect(foundryDelta({ data: { attributes: { hp: { value: 0 } } } })).toEqual({ hp: 0 });
    expect(foundryDelta(null)).toEqual({});
  });
});

describe('foundrySheets.rules', () => {
  it('plays 2024 in a world set to the modern rules', () => {
    const world = (version: unknown) => (key: string) => (key === 'dnd5e.rulesVersion' ? version : undefined);
    expect(foundrySheets.rules(world('modern'))).toBe('2024');
    expect(foundrySheets.rules(world('legacy'))).toBe('2014');
    expect(foundrySheets.rules(world(undefined))).toBeUndefined();
  });
});

describe('Foundry item names', () => {
  it('find our SRD items, magic variants too', () => {
    const items = srdFor('2014').items;
    expect(byName(items, 'Longsword +1')).toBe('longsword-plus-1');
    expect(byName(items, 'Flame Tongue Greatsword')).toBe('flame-tongue-greatsword');
    expect(byName(items, 'Ring of Resistance (Fire)')).toBe('ring-of-resistance-fire');
    expect(byName(items, 'Plate Armor +2')).toBe('plate-plus-2');
  });
});
