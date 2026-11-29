import type { ReactNode } from 'react';
import { useNumberDraft } from './kit/use-number-draft.ts';
import { Input } from './kit/input.tsx';
import { Checkbox } from './kit/checkbox.tsx';

// Small form controls for the GM's token editor, styled to match the sheet.

export function Field({ label, children, wide }: Readonly<{ label: string; children: ReactNode; wide?: boolean }>) {
  return (
    <label className={wide ? 'ed-field wide' : 'ed-field'}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export function TextInput({
  value,
  onChange,
  placeholder,
  list,
}: Readonly<{
  value: string | undefined;
  onChange: (v: string | undefined) => void;
  placeholder?: string;
  list?: string;
}>) {
  return (
    <Input
      type="text"
      value={value ?? ''}
      placeholder={placeholder}
      list={list}
      onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)}
    />
  );
}

/**
 * A number field; empty means "use the default", shown as the placeholder.
 * It may stand empty while typed: an emptied field is sent only when it is left.
 */
export function NumberInput({
  value,
  onChange,
  placeholder,
  min,
  max,
  className,
  label,
}: Readonly<{
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  placeholder?: string | number;
  min?: number;
  max?: number;
  className?: string;
  label?: string;
}>) {
  const draft = useNumberDraft(value === undefined ? '' : String(value), onChange, () => onChange(undefined));
  return (
    <Input
      type="number"
      className={className}
      min={min}
      max={max}
      aria-label={label}
      placeholder={placeholder === undefined ? '' : String(placeholder)}
      {...draft}
    />
  );
}

export function Check({
  label,
  checked,
  onChange,
}: Readonly<{ label: string; checked: boolean; onChange: (v: boolean) => void }>) {
  return (
    <label className="ed-check">
      <Checkbox checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      <span>{label}</span>
    </label>
  );
}
