import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from 'react';
import type * as React from 'react';
import { cn } from '@/lib/utils';
import { Input } from './input.tsx';
import { Popover, PopoverAnchor, PopoverContent } from './popover.tsx';
import { suggestKey } from './suggest-keys.ts';

// A text field that offers words while it is typed in (a combobox): the
// caller says what fits at the caret and which stretch of text a pick
// replaces; arrows walk the list, Enter or Tab takes one, Escape shuts it.
// Focus stays in the field the whole time.

export interface Suggestion {
  value: string;
  /** Shown beside the word, quieter (what a name reads, which kind of word it is). */
  detail?: ReactNode;
}

/** What fits at the caret, and the stretch `from`..`to` a pick replaces. */
export interface Suggestions {
  from: number;
  to: number;
  items: Suggestion[];
}

type Props = Omit<React.ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string;
  onValueChange: (value: string) => void;
  suggest: (value: string, caret: number) => Suggestions | undefined;
};

function SuggestInput({ value, onValueChange, suggest, onKeyDown, onBlur, className, ...props }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const list = useId();
  const [open, setOpen] = useState<Suggestions>();
  const [active, setActive] = useState(0);
  const look = (text: string) => {
    setOpen(suggest(text, input.current?.selectionStart ?? text.length));
    setActive(0);
  };
  const pick = (item: Suggestion) => {
    if (!open) return;
    const text = value.slice(0, open.from) + item.value + value.slice(open.to);
    const caret = open.from + item.value.length;
    onValueChange(text);
    setOpen(undefined);
    requestAnimationFrame(() => input.current?.setSelectionRange(caret, caret));
  };
  const keys = (e: KeyboardEvent<HTMLInputElement>) => {
    const act = suggestKey(e.key, active, open?.items.length ?? 0);
    if (act) e.preventDefault();
    if (act && 'move' in act) setActive(act.move);
    if (act && 'pick' in act) pick(open!.items[act.pick]!);
    if (act && 'close' in act) setOpen(undefined);
    onKeyDown?.(e);
  };
  const shown = open && open.items.length > 0;
  return (
    <Popover open={shown} onOpenChange={(on) => !on && setOpen(undefined)}>
      <PopoverAnchor asChild>
        <Input
          ref={input}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={shown === true}
          aria-controls={shown ? list : undefined}
          aria-activedescendant={shown ? `${list}-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          className={className}
          value={value}
          onChange={(e) => {
            onValueChange(e.target.value);
            look(e.target.value);
          }}
          onKeyDown={keys}
          onBlur={(e) => {
            setOpen(undefined);
            onBlur?.(e);
          }}
          {...props}
        />
      </PopoverAnchor>
      <PopoverContent
        align="start"
        sideOffset={4}
        className="w-auto min-w-40 p-1"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.target === input.current && e.preventDefault()}
      >
        <SuggestList id={list} items={open?.items ?? []} active={active} onPick={pick} />
      </PopoverContent>
    </Popover>
  );
}

function SuggestList({
  id,
  items,
  active,
  onPick,
}: Readonly<{ id: string; items: Suggestion[]; active: number; onPick: (item: Suggestion) => void }>) {
  return (
    <div id={id} role="listbox" data-slot="suggest-list" className="flex max-h-60 flex-col overflow-y-auto">
      {items.map((item, i) => (
        <div
          key={item.value}
          id={`${id}-${i}`}
          role="option"
          aria-selected={i === active}
          data-slot="suggest-option"
          className={cn(
            'flex cursor-pointer items-baseline justify-between gap-4 rounded-sm px-2 py-1 pointer-coarse:py-2.5 text-sm',
            i === active && 'bg-accent text-accent-foreground',
          )}
          // Pressing an option keeps focus in the field, so the list stays until the pick.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick(item)}
        >
          <span>{item.value}</span>
          {item.detail && <span className="text-xs text-muted-foreground">{item.detail}</span>}
        </div>
      ))}
    </div>
  );
}

export { SuggestInput };
