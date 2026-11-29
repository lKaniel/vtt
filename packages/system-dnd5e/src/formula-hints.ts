import { diceFormula } from '@vtt/shared';
import { DamageTypeSchema } from './stats-schema.ts';
import { FORMULA_NAMES, type FormulaVars, typedDamage, weaponFormulaProblem } from './weapon-formula.ts';

// Help for typing a formula field: what may come next at the caret (the
// names a weapon formula reads, damage types, dice sizes) and the words in
// it the game can't read, each with the nearest word it can ("fier": fire).
// The same reading as weapon-formula.ts, so a word offered here always rolls.

/**
 * Which formula a field holds: a weapon's damage formula (names and damage
 * types), its attack formula (names), damage that names its types (what
 * rides on a hit), or plain dice ("2d6+3").
 */
export type FormulaKind = 'damage' | 'hit' | 'typed' | 'dice';

export interface FormulaHint {
  text: string;
  group: 'name' | 'type' | 'dice';
  /** What a name reads (its alias's value). */
  reads?: keyof FormulaVars;
}

/** The hints for the word at the caret, which `from`..`to` spans. */
export interface FormulaHints {
  from: number;
  to: number;
  hints: FormulaHint[];
}

/** A word the formula can't read, and the nearest one it can. */
export interface FormulaSlip {
  from: number;
  to: number;
  word: string;
  closest?: string;
}

const DICE = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'];
const NAME_HINTS: FormulaHint[] = Object.entries(FORMULA_NAMES).map(([text, reads]) => ({
  text,
  group: 'name',
  reads,
}));
const TYPE_HINTS: FormulaHint[] = DamageTypeSchema.options.map((text) => ({ text, group: 'type' }));
const WORDS: Readonly<Record<FormulaKind, FormulaHint[]>> = {
  damage: [...NAME_HINTS, ...TYPE_HINTS],
  hit: NAME_HINTS,
  typed: TYPE_HINTS,
  dice: [],
};

interface Word {
  from: number;
  to: number;
  text: string;
  dice: boolean;
}

const WORD = /@?[a-zа-яёіїєґ]+\d*/giu;
const DIE_LETTER = /^[dв]\d*$/iu;
const KEEP = /^(kh|kl|лр|лд)\d*$/iu;

/** The words in a formula, telling dice ("d6", "kh1", a Ukrainian "в10") from names. */
function words(src: string): Word[] {
  return [...src.matchAll(WORD)].map((m) => {
    const text = m[0];
    const from = m.index;
    const afterNumber = /\d/.test(src.charAt(from - 1));
    const dice = (DIE_LETTER.test(text) && (afterNumber || /\d/.test(text))) || (KEEP.test(text) && afterNumber);
    return { from, to: from + text.length, text, dice };
  });
}

/** `word` without its digits or a leading @, lower-cased. */
const bare = (word: string) => (/[^@\d]+/u.exec(word)?.[0] ?? '').toLowerCase();

/** What may go where the caret is, or undefined when nothing helps (between words, a word done). */
export function formulaHints(src: string, caret: number, kind: FormulaKind): FormulaHints | undefined {
  const word = words(src).find((w) => w.from < caret && caret <= w.to);
  if (!word) return undefined;
  const typed = src.slice(word.from, caret).toLowerCase();
  const hints = word.dice ? diceHints(typed) : wordHints(typed.replace(/^@/, ''), WORDS[kind]);
  const done = hints.length === 1 && hints[0]!.text === word.text.toLowerCase();
  return hints.length && !done ? { from: word.from, to: word.to, hints } : undefined;
}

const diceHints = (typed: string): FormulaHint[] =>
  DICE.filter((d) => d.startsWith(typed.replace('в', 'd'))).map((text) => ({ text, group: 'dice' }));

/** The words starting like `typed`, else the nearest ones (a typo). */
function wordHints(typed: string, list: FormulaHint[]): FormulaHint[] {
  if (!typed) return [];
  const starting = list.filter((h) => h.text.startsWith(typed));
  return starting.length ? starting : nearest(typed, list);
}

/** The formula with `hint` in place of the word, and where the caret goes. */
export function withHint(src: string, at: FormulaHints, hint: string): { text: string; caret: number } {
  return { text: src.slice(0, at.from) + hint + src.slice(at.to), caret: at.from + hint.length };
}

/** Every word in `src` the formula can't read, in order. */
export function formulaSlips(src: string, kind: FormulaKind): FormulaSlip[] {
  const list = WORDS[kind];
  return words(src)
    .filter((w) => !w.dice && !list.some((h) => h.text === w.text.toLowerCase()))
    .map((w) => {
      const closest = nearest(bare(w.text), list)[0]?.text;
      return { from: w.from, to: w.to, word: w.text, ...(closest && { closest }) };
    });
}

/** Why the game can't read `src` as `kind`, or undefined when it can (or it is empty). */
export function formulaProblem(src: string, kind: FormulaKind): string | undefined {
  if (!src.trim()) return undefined;
  if (kind === 'damage' || kind === 'hit') return weaponFormulaProblem(src, kind);
  if (kind === 'dice') return diceFormula(src) ? undefined : `"${src.trim()}" can't be rolled; write it like 2d6+3`;
  try {
    typedDamage(src);
    return undefined;
  } catch (e) {
    return (e as Error).message;
  }
}

/** The words of `list` nearest to `word`, when near enough to be a slip of the keys. */
function nearest(word: string, list: FormulaHint[]): FormulaHint[] {
  const most = word.length <= 4 ? 1 : 2;
  const scored = list.map((h) => ({ h, d: distance(word, h.text) })).filter(({ d }) => d <= most);
  const best = Math.min(...scored.map(({ d }) => d));
  return scored.filter(({ d }) => d === best).map(({ h }) => h);
}

/** Edits from `a` to `b`: letters added, taken away, changed or swapped with their neighbour. */
export function distance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) rows[0]![j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) rows[i]![j] = step(rows, { a, b }, i, j);
  return rows[a.length]![b.length]!;
}

function step(rows: number[][], { a, b }: { a: string; b: string }, i: number, j: number): number {
  const at = (r: number, c: number) => rows[r]![c]!;
  const cost = a[i - 1] === b[j - 1] ? 0 : 1;
  const best = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + cost);
  const swapped = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1];
  return swapped ? Math.min(best, at(i - 2, j - 2) + 1) : best;
}
