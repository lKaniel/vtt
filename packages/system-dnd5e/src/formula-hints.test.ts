import { describe, expect, it } from 'vitest';
import { formulaHints, formulaProblem, formulaSlips, withHint } from './formula-hints.ts';

// What a formula field offers while it is typed in (names, damage types,
// dice sizes) and the words in it that the formula can't read, each with
// the nearest word it can.

const texts = (src: string, kind: Parameters<typeof formulaHints>[2], caret = src.length) =>
  formulaHints(src, caret, kind)?.hints.map((h) => h.text);

describe('formula hints while typing', () => {
  it('offers the names and damage types that start with the word at the caret', () => {
    expect(texts('1d8 + 1d6 fi', 'damage')).toEqual(['fire']);
    expect(texts('2*d', 'damage')).toEqual(['dex', 'dexterity']);
    expect(texts('1d10 p', 'damage')).toEqual(['prof', 'proficiency', 'pb', 'piercing', 'poison', 'psychic']);
  });

  it('keeps to what each kind of field reads', () => {
    expect(texts('p', 'hit')).toEqual(['prof', 'proficiency', 'pb']);
    expect(texts('2d6 p', 'typed')).toEqual(['piercing', 'poison', 'psychic']);
    expect(texts('2d6 p', 'dice')).toBeUndefined();
  });

  it('offers dice sizes after a number and a d', () => {
    expect(texts('2d', 'dice')).toEqual(['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100']);
    expect(texts('1d1', 'damage')).toEqual(['d10', 'd12', 'd100']);
    expect(formulaHints('2d', 2, 'damage')).toMatchObject({ from: 1, to: 2 });
  });

  it('says what each name reads', () => {
    expect(formulaHints('l', 1, 'hit')?.hints).toEqual([
      { text: 'level', group: 'name', reads: 'level' },
      { text: 'lvl', group: 'name', reads: 'level' },
    ]);
    expect(formulaHints('ac', 2, 'typed')?.hints).toEqual([{ text: 'acid', group: 'type' }]);
  });

  it('reads the whole word around the caret and a Foundry-style @', () => {
    expect(formulaHints('1d6 fir + 2', 6, 'damage')).toMatchObject({ from: 4, to: 7, hints: [{ text: 'fire' }] });
    expect(formulaHints('@st', 3, 'hit')).toMatchObject({ from: 0, to: 3 });
    expect(texts('@st', 'hit')).toEqual(['str', 'strength']);
  });

  it('offers the nearest words when none starts like a typo', () => {
    expect(texts('1d6 fier', 'damage')).toEqual(['fire']);
    expect(texts('dxe', 'hit')).toEqual(['dex']);
  });

  it('offers nothing between words or once the word is complete', () => {
    expect(formulaHints('1d6 + ', 6, 'damage')).toBeUndefined();
    expect(formulaHints('1d6 fire', 8, 'damage')).toBeUndefined();
    expect(formulaHints('1d6', 3, 'damage')).toBeUndefined();
  });
});

describe('putting a hint in', () => {
  it('replaces the word and puts the caret after it', () => {
    const list = formulaHints('1d6 fi + 2', 6, 'damage')!;
    expect(withHint('1d6 fi + 2', list, 'fire')).toEqual({ text: '1d6 fire + 2', caret: 8 });
    const dice = formulaHints('2d', 2, 'dice')!;
    expect(withHint('2d', dice, 'd6')).toEqual({ text: '2d6', caret: 3 });
  });
});

describe('misspelt words', () => {
  it('finds each word the formula does not know, with the nearest it does', () => {
    expect(formulaSlips('1d8 slashng + 1d6 fier + stre + prof', 'damage')).toEqual([
      { from: 4, to: 11, word: 'slashng', closest: 'slashing' },
      { from: 18, to: 22, word: 'fier', closest: 'fire' },
      { from: 25, to: 29, word: 'stre', closest: 'str' },
    ]);
  });

  it('reads dice letters, kept dice and a Ukrainian layout as dice, not words', () => {
    expect(formulaSlips('2d20kh1 + 1в10 + d4 + dex', 'damage')).toEqual([]);
  });

  it('turns @str into str and has no nearest word for nonsense', () => {
    expect(formulaSlips('@str + 1', 'hit')).toEqual([{ from: 0, to: 4, word: '@str', closest: 'str' }]);
    expect(formulaSlips('dex + qqqqqq', 'hit')).toEqual([{ from: 6, to: 12, word: 'qqqqqq' }]);
  });

  it('knows a damage type is not a name in an attack formula, and no words in plain dice', () => {
    expect(formulaSlips('dex + fire', 'hit')).toEqual([{ from: 6, to: 10, word: 'fire' }]);
    expect(formulaSlips('1d6 + mod', 'dice')).toEqual([{ from: 6, to: 9, word: 'mod' }]);
    expect(formulaSlips('2d6 poisn', 'typed')).toEqual([{ from: 4, to: 9, word: 'poisn', closest: 'poison' }]);
  });
});

describe('what is wrong with a formula', () => {
  it('reads each kind as the game will', () => {
    expect(formulaProblem('1d10 psychic + 2*dex', 'damage')).toBeUndefined();
    expect(formulaProblem('dex + prof + 1', 'hit')).toBeUndefined();
    expect(formulaProblem('2d6 poison + 1d4 acid', 'typed')).toBeUndefined();
    expect(formulaProblem('2d4+2', 'dice')).toBeUndefined();
    expect(formulaProblem('', 'dice')).toBeUndefined();
  });

  it('says why it can not be read', () => {
    expect(formulaProblem('1d6 fier', 'damage')).toContain('fier');
    expect(formulaProblem('1d6 +', 'damage')).toBeDefined();
    expect(formulaProblem('2d6', 'typed')).toContain('Name a damage type');
    expect(formulaProblem('2d6 fire', 'dice')).toBeDefined();
  });
});
