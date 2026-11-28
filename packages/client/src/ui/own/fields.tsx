import { type ReactNode, useState } from 'react';
import { Input } from '../kit/input.tsx';
import type { Spell } from '@vtt/system-dnd5e';
import { Checkbox } from '../kit/checkbox.tsx';
import { Label } from '../kit/label.tsx';
import { t } from '../../i18n/index.ts';

/** What useChecked needs of a schema (zod's safeParse), without the client importing zod. */
export interface Checks<T> {
  safeParse(value: unknown): { success: true; data: T } | { success: false; error: { issues: { message: string }[] } };
}

/** A labelled field in an editor's grid; `wide` spans both columns. */
export function Field({
  label,
  wide,
  group,
  children,
}: Readonly<{ label: string; wide?: boolean; group?: boolean; children: ReactNode }>) {
  const span = wide ? 'col-span-2' : '';
  // Several controls under one heading: a group, so a click on the heading presses none of them.
  if (group)
    return (
      <div role="group" aria-label={label} className={`flex flex-col gap-1 ${span}`}>
        <span className="font-display text-xs tracking-wider text-muted-foreground select-none">{label}</span>
        {children}
      </div>
    );
  return (
    <Label className={`flex-col items-stretch gap-1 ${span}`}>
      {label}
      {children}
    </Label>
  );
}

/** Options for a SelectField from plain values. */
export const choices = (values: readonly string[], label = (v: string) => v[0]!.toUpperCase() + v.slice(1)) =>
  values.map((value) => ({ value, label: label(value) }));

/**
 * An editor's working copy: changes show at once, and reach `onSave` only
 * when `schema` accepts them (a half-typed name is kept here, not saved).
 */
export function useChecked<T>(start: T, schema: Checks<T>, onSave: (value: T) => void) {
  const [draft, setDraft] = useState(start);
  const [problem, setProblem] = useState<string>();
  const change = (patch: Partial<T>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    const parsed = schema.safeParse(next);
    setProblem(parsed.success ? undefined : parsed.error.issues[0]?.message);
    if (parsed.success) onSave(parsed.data);
  };
  return { draft, change, replace: (next: T) => change(next), problem };
}

/** Why the last change wasn't saved, under the fields. */
export function Problem({ text }: Readonly<{ text?: string }>) {
  return text ? <p className="text-xs text-[#e2766e]">{t('own.notSaved', { text })}</p> : null;
}

/** The name, across the top of every editor. */
export function NameField({ name, onChange }: Readonly<{ name: string; onChange: (name: string) => void }>) {
  return (
    <Field label={t('own.name')} wide>
      <Input value={name} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

export type SpellChange = (patch: Partial<Spell>) => void;
export type SpellReplace = (next: Spell) => void;

/** One field with a tick box beside its label. */
export function Tick({
  label,
  on,
  onChange,
}: Readonly<{ label: string; on: boolean; onChange: (on: boolean) => void }>) {
  return (
    <Field label={label}>
      <Checkbox checked={on} onCheckedChange={(v) => onChange(v === true)} />
    </Field>
  );
}
