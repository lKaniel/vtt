import {
  type FormulaHint,
  formulaHints,
  type FormulaKind,
  formulaProblem,
  formulaSlips,
  type FormulaVars,
} from '@vtt/system-dnd5e';
import { useId } from 'react';
import type * as React from 'react';
import { type MessageKey, t } from '../../i18n/index.ts';
import { Button } from '../kit/button.tsx';
import { Label } from '../kit/label.tsx';
import { SuggestInput, type Suggestions } from '../kit/suggest-input.tsx';

// A formula field in the editors (a weapon's damage and attack formulas,
// dice on spells, items and effects): it offers the words that fit while
// typing (system-dnd5e formula-hints.ts) and says under itself which word
// it can't read, with the nearest one it can on a button.

const READS: Readonly<Record<keyof FormulaVars, MessageKey>> = {
  str: 'formula.reads.str',
  dex: 'formula.reads.dex',
  con: 'formula.reads.con',
  int: 'formula.reads.int',
  wis: 'formula.reads.wis',
  cha: 'formula.reads.cha',
  mod: 'formula.reads.mod',
  prof: 'formula.reads.prof',
  level: 'formula.reads.level',
};

const KNOWN: Readonly<Record<FormulaKind, MessageKey>> = {
  damage: 'formula.known.damage',
  hit: 'formula.known.hit',
  typed: 'formula.known.typed',
  dice: 'formula.known.dice',
};

const detail = (hint: FormulaHint): string => {
  if (hint.reads) return t(READS[hint.reads]);
  return t(hint.group === 'type' ? 'formula.damageType' : 'formula.die');
};

const suggester =
  (kind: FormulaKind) =>
  (value: string, caret: number): Suggestions | undefined => {
    const at = formulaHints(value, caret, kind);
    return at && { from: at.from, to: at.to, items: at.hints.map((h) => ({ value: h.text, detail: detail(h) })) };
  };

type InputProps = Omit<React.ComponentProps<'input'>, 'value' | 'onChange'> & {
  kind: FormulaKind;
  value: string;
  onValueChange: (value: string) => void;
};

/** A formula field with its suggestions and, under it, what it can't read. */
export function FormulaInput({ kind, value, onValueChange, className, ...props }: InputProps) {
  const note = useId();
  const problem = formulaProblem(value, kind);
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className ?? ''}`}>
      <SuggestInput
        value={value}
        onValueChange={onValueChange}
        suggest={suggester(kind)}
        aria-invalid={problem !== undefined}
        aria-describedby={problem ? note : undefined}
        {...props}
      />
      {problem && <FormulaNote id={note} kind={kind} value={value} problem={problem} fix={onValueChange} />}
    </div>
  );
}

/** The first word it can't read, and the nearest one it can; else why it can't be read. */
function FormulaNote({
  id,
  kind,
  value,
  problem,
  fix,
}: Readonly<{ id: string; kind: FormulaKind; value: string; problem: string; fix: (value: string) => void }>) {
  const slip = formulaSlips(value, kind)[0];
  const said = (text: string) => (
    <span id={id} className="text-xs text-[#e2766e]">
      {text}
    </span>
  );
  if (!slip) return said(problem);
  if (!slip.closest) return said(t('formula.unknown', { word: slip.word, known: t(KNOWN[kind]) }));
  const closest = slip.closest;
  return (
    <div className="flex flex-wrap items-center gap-x-2">
      {said(t('formula.didYouMean', { word: slip.word, closest }))}
      <Button variant="link" size="sm" onClick={() => fix(value.slice(0, slip.from) + closest + value.slice(slip.to))}>
        {t('formula.use', { closest })}
      </Button>
    </div>
  );
}

/** A labelled formula field in an editor's grid; `wide` spans both columns. */
export function FormulaField({ label, wide, ...props }: InputProps & { label: string; wide?: boolean }) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-1 ${wide ? 'col-span-2' : ''}`}>
      <Label htmlFor={id}>{label}</Label>
      <FormulaInput id={id} {...props} />
    </div>
  );
}
