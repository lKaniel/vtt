import { choicesDue, homebrewIssues, ItemSchema, SpellSchema } from '@vtt/system-dnd5e';
import { describe, expect, it } from 'vitest';
import {
  blankClass,
  blankItem,
  blankSpell,
  classOfDoc,
  classPatch,
  freshId,
  homebrewFrom,
  itemOfDoc,
  itemPatch,
  levelTableText,
  parseLevelTable,
  spellOfDoc,
  spellPatch,
  withoutAt,
  withAt,
} from './homebrew-edit.ts';

describe('editing a homebrew class', () => {
  it('writes level tables as "1: 4, 5: 10" and reads them back', () => {
    expect(
      levelTableText([
        [1, 4],
        [5, 10],
      ]),
    ).toBe('1: 4, 5: 10');
    expect(parseLevelTable('5:10, 1: 4,, 30: 2, x: 1')).toEqual([
      [1, 4],
      [5, 10],
    ]);
    expect(parseLevelTable('')).toEqual([]);
  });

  it('starts from a class the rules accept', () => {
    const cls = blankClass('seer', 'Seer');
    expect(homebrewIssues(cls)).toEqual([]);
    expect(cls).toMatchObject({ id: 'seer', kind: 'class', name: 'Seer', hitDie: 8 });
  });

  it('changes and removes list rows', () => {
    expect(withAt(['a', 'b'], 1, 'c')).toEqual(['a', 'c']);
    expect(withoutAt(['a', 'b'], 0)).toEqual(['b']);
  });

  it('counts the options a character still has to pick', () => {
    const cls = {
      ...blankClass('seer', 'Seer'),
      choices: [
        {
          id: 'gift',
          name: 'Gifts',
          count: [
            [2, 1],
            [5, 2],
          ] as [number, number][],
        },
      ],
      features: [
        { id: 'a', name: 'A', level: 2, choice: 'gift', description: '', recharge: 'long' as const },
        { id: 'b', name: 'B', level: 6, choice: 'gift', description: '', recharge: 'long' as const },
      ],
    };
    expect(choicesDue(cls, 5, ['seer/a'])).toEqual([
      { id: 'gift', name: 'Gifts', count: 2, picked: ['a'], options: [{ id: 'a', name: 'A' }] },
    ]);
    expect(choicesDue(cls, 1, [])).toEqual([]);
  });

  it('reads a document into a draft, and the draft back as one patch', () => {
    const doc = { id: 'seer', type: 'homebrew', rev: 2, kind: 'class', name: 'Seer', hitDie: 6, saves: ['wis'] };
    const draft = classOfDoc(doc);
    expect(draft).toMatchObject({ id: 'seer', name: 'Seer', hitDie: 6, features: [] });
    expect(classOfDoc({ id: 'x', type: 'homebrew', rev: 0, kind: 'class', name: 'X', hitDie: 'd8' })).toMatchObject({
      id: 'x',
      name: 'X',
      hitDie: 8,
    });
    expect(classPatch({ ...draft, subclassLevel: 3 })).toMatchObject({
      name: 'Seer',
      hitDie: 6,
      subclassLevel: 3,
      spellcasting: null,
      scales: null,
    });
  });

  it('makes ids from names, free in their list', () => {
    expect(freshId('Far Weaving', [{ id: 'far-weaving' }])).toBe('far-weaving-2');
    expect(freshId('Echo', [])).toBe('echo');
    expect(freshId('!!', [])).toBe('item');
  });
});

describe('homebrew spells', () => {
  it('starts a spell the schema takes, and patches it with removed fields as null', () => {
    const blank = blankSpell('sun-glare', 'Sun Glare');
    expect(blank).toMatchObject({ id: 'sun-glare', kind: 'spell', name: 'Sun Glare', level: 1 });
    expect(SpellSchema.safeParse(blank).success).toBe(true);
    const doc = {
      ...blank,
      type: 'homebrew',
      rev: 3,
      ownership: { default: 'observer' },
      area: { shape: 'cone', size: 15 },
    };
    const { area: _gone, ...rest } = SpellSchema.parse(doc);
    const patch = spellPatch(doc, { ...rest, range: 30 });
    expect(patch).toMatchObject({ range: 30, area: null });
    expect(patch).not.toHaveProperty('id');
    expect(patch).not.toHaveProperty('ownership');
    expect(patch).not.toHaveProperty('rev');
    expect(spellOfDoc(doc as never).area).toEqual({ shape: 'cone', size: 15, width: 5 });
  });
});

describe('homebrew items', () => {
  it('starts an item the rules accept, kept under the document’s `item`', () => {
    const doc = blankItem('moon-lantern', 'Moon Lantern');
    expect(doc).toMatchObject({ id: 'moon-lantern', kind: 'item', name: 'Moon Lantern', item: { type: 'gear' } });
    expect(homebrewIssues(doc)).toEqual([]);
    expect(itemOfDoc({ ...doc, type: 'homebrew', rev: 0 })).toMatchObject({
      id: 'moon-lantern',
      name: 'Moon Lantern',
      type: 'gear',
      weight: 0,
    });
  });

  it('reads an unreadable document as a blank item, and patches name and item in one go', () => {
    expect(itemOfDoc({ id: 'x', type: 'homebrew', rev: 1, kind: 'item', name: 'X', item: { type: 'boat' } })).toEqual(
      expect.objectContaining({ id: 'x', name: 'X', type: 'gear' }),
    );
    const sword = ItemSchema.parse({
      id: 'x',
      name: 'Glass Sword',
      type: 'weapon',
      category: 'martial',
      kind: 'melee',
      damage: { dice: '1d8', type: 'slashing' },
      properties: [],
    });
    const patch = itemPatch(sword);
    expect(patch.name).toBe('Glass Sword');
    expect(patch.item).toMatchObject({ type: 'weapon', weight: 0 });
    expect(patch.item).not.toHaveProperty('id');
    expect(patch.item).not.toHaveProperty('name');
  });

  it('copies something made on a sheet into a homebrew document under a free id', () => {
    const own = ItemSchema.parse({ id: 'new-item', name: 'Dagger', type: 'gear' });
    const taken = new Set(['dagger']);
    const doc = homebrewFrom('item', own, (id) => taken.has(id));
    expect(doc).toMatchObject({ id: 'dagger-2', kind: 'item', name: 'Dagger', item: { type: 'gear' } });
    expect(homebrewIssues(doc)).toEqual([]);
    const spell = blankSpell('new-spell', 'Sun Glare');
    const copied = homebrewFrom('spell', spell, () => false);
    expect(copied).toMatchObject({ id: 'sun-glare', kind: 'spell', name: 'Sun Glare', level: 1 });
    expect(homebrewIssues(copied)).toEqual([]);
  });
});
