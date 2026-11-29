import { describe, expect, it } from 'vitest';
import {
  classRows,
  cycleSave,
  cycleSkill,
  setSkillAbility,
  setSkillValue,
  listText,
  parseList,
  setAbility,
  setClasses,
  toggleFeature,
  setOwnership,
  setStat,
  tokenPatch,
} from './token-edit.ts';

describe('the GM token editor', () => {
  it('sends only what changed, and null for what was cleared', () => {
    const before = { id: 'g', name: 'Goblin', hp: 3, speed: 30, stats: { level: 2 }, sheet: { ac: 15 } };
    const after = { id: 'g', name: 'Snik', speed: 30, stats: { level: 3 }, sheet: { ac: 15 } };
    expect(tokenPatch(before, after)).toEqual({ name: 'Snik', hp: null, stats: { level: 3 } });
    expect(tokenPatch(before, before)).toEqual({});
  });

  it('drops empty stats and abilities instead of writing blanks', () => {
    expect(setStat({ name: 'a', stats: { level: 2 } }, 'level', undefined)).toEqual({ name: 'a' });
    expect(setStat({ name: 'a' }, 'class', 'Wizard')).toEqual({ name: 'a', stats: { class: 'Wizard' } });
    expect(setAbility({ stats: { abilities: { str: 12 } } }, 'str', undefined)).toEqual({});
    expect(setAbility({}, 'dex', 14)).toEqual({ stats: { abilities: { dex: 14 } } });
  });

  it('takes any whole ability score, huge or negative', () => {
    expect(setAbility({}, 'str', 158)).toEqual({ stats: { abilities: { str: 158 } } });
    expect(setAbility({}, 'str', -3)).toEqual({ stats: { abilities: { str: -3 } } });
    expect(setAbility({}, 'str', 12.5)).toEqual({ stats: { abilities: { str: 12 } } });
  });

  it('reads damage type lists typed with commas, keeping only real types', () => {
    expect(parseList('Fire, cold ,  , banana')).toEqual(['fire', 'cold']);
    expect(listText(['fire', 'cold'])).toBe('fire, cold');
  });
});

describe('ownership in the editor', () => {
  it('sets one player’s level, or everyone’s default', () => {
    const t = { ownership: { default: 'limited' as const, ana: 'owner' as const, bo: 'observer' as const } };
    expect(setOwnership(t, 'bo', 'owner').ownership).toEqual({ default: 'limited', ana: 'owner', bo: 'owner' });
    expect(setOwnership(t, 'bo', 'limited').ownership).toEqual({ default: 'limited', ana: 'owner' });
    expect(setOwnership(t, 'default', 'none').ownership).toEqual({ default: 'none', ana: 'owner', bo: 'observer' });
  });

  it('leaves a document that says nothing special without ownership', () => {
    expect(
      setOwnership({ ownership: { default: 'limited' as const, ana: 'owner' as const } }, 'ana', 'limited'),
    ).toEqual({});
    expect(setOwnership({}, 'ana', 'owner')).toEqual({ ownership: { default: 'limited', ana: 'owner' } });
  });

  it('keeps one class as class and level, and several as a classes list', () => {
    const d = { id: 'h', stats: { abilities: { str: 12 } } };
    const two = setClasses(d, [
      { class: 'fighter', level: 3 },
      { class: 'wizard', level: 2 },
    ]);
    expect(two.stats).toEqual({
      abilities: { str: 12 },
      classes: [
        { class: 'fighter', level: 3 },
        { class: 'wizard', level: 2 },
      ],
    });
    expect(classRows(two)).toHaveLength(2);
    const one = setClasses(two, [{ class: 'fighter', level: 4 }]);
    expect(one.stats).toEqual({ abilities: { str: 12 }, class: 'fighter', level: 4 });
    expect(classRows(one)).toEqual([{ class: 'fighter', level: 4 }]);
    expect(setClasses(one, []).stats).toEqual({ abilities: { str: 12 } });
  });

  it('keeps a subclass in the classes list, even for one class', () => {
    const d = setClasses({ id: 'h', stats: {} }, [{ class: 'illusionist', level: 3, subclass: 'dreamer' }]);
    expect(d.stats).toEqual({ classes: [{ class: 'illusionist', level: 3, subclass: 'dreamer' }] });
    expect(classRows(d)).toEqual([{ class: 'illusionist', level: 3, subclass: 'dreamer' }]);
  });

  it('picks and unpicks a class option', () => {
    const start: { id: string; stats?: { features?: string[] } } = { id: 'h', stats: { features: ['seer/a'] } };
    const d = toggleFeature(start, 'seer/b');
    expect(d.stats?.features).toEqual(['seer/a', 'seer/b']);
    expect(toggleFeature(toggleFeature(d, 'seer/a'), 'seer/b').stats?.features).toBeUndefined();
  });
});

describe('cycleSkill', () => {
  it('goes from untrained to proficient to expertise and back', () => {
    const blank: Parameters<typeof setStat>[0] = {};
    const one = cycleSkill(blank, 'stealth');
    expect(one.stats).toEqual({ skills: ['stealth'] });
    const two = cycleSkill(one, 'stealth');
    expect(two.stats).toEqual({ skills: ['stealth'], expertise: ['stealth'] });
    expect(cycleSkill(two, 'stealth').stats).toBeUndefined();
  });
});

describe('cycleSave', () => {
  it('steps a save from what the sheet shows to the next: none, proficient, expertise', () => {
    const blank: Parameters<typeof setStat>[0] = {};
    const one = cycleSave(blank, 'con', 1);
    expect(one.stats).toEqual({ saves: { con: 2 } });
    const two = cycleSave(one, 'con', 2);
    expect(two.stats).toEqual({ saves: { con: 0 } });
    expect(cycleSave(two, 'dex', 0).stats).toEqual({ saves: { con: 0, dex: 1 } });
  });
});

describe('setSkillValue', () => {
  it("types a free skill's bonus, and 0 takes it away", () => {
    const blank: Parameters<typeof setStat>[0] = {};
    const set = setSkillValue(blank, 'psychic-resistance', 5);
    expect(set.stats).toEqual({ skillValues: { 'psychic-resistance': 5 } });
    expect(setSkillValue(set, 'psychic-resistance', 0).stats).toBeUndefined();
  });
});

describe('setSkillAbility', () => {
  it("picks a character's own ability for a skill; its default takes the pick away", () => {
    const blank: Parameters<typeof setStat>[0] = {};
    const set = setSkillAbility(blank, 'psychic-resistance', 'none', 'wis');
    expect(set.stats).toEqual({ skillAbilities: { 'psychic-resistance': 'none' } });
    expect(setSkillAbility(set, 'psychic-resistance', 'wis', 'wis').stats).toBeUndefined();
  });
});
