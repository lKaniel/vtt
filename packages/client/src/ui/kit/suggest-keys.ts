// The keys a field with suggestions answers while its list is open: the
// arrows walk the list (round the ends), Enter and Tab take the lit one,
// Escape shuts it. Anything else is typing.

export type SuggestKey = { move: number } | { pick: number } | { close: true } | undefined;

/** What `key` does to a list of `count` suggestions with `active` lit. */
export function suggestKey(key: string, active: number, count: number): SuggestKey {
  if (!count) return undefined;
  if (key === 'ArrowDown') return { move: (active + 1) % count };
  if (key === 'ArrowUp') return { move: (active - 1 + count) % count };
  if (key === 'Enter' || key === 'Tab') return { pick: active };
  if (key === 'Escape') return { close: true };
  return undefined;
}
