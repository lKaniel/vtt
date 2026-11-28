import { useState } from 'react';

/** A number field's text while it is typed: a field may stand empty, or half-typed ("-"), until it is left. */
export function useNumberDraft(shown: string, commit: (n: number) => void, leftEmpty?: () => void) {
  const [draft, setDraft] = useState<string | null>(null);
  return {
    value: draft ?? shown,
    onChange: (e: { target: { value: string } }) => {
      const text = e.target.value;
      setDraft(text);
      const n = Number(text);
      if (text.trim() !== '' && Number.isFinite(n)) commit(n);
    },
    onBlur: () => {
      if (draft !== null && draft.trim() === '') leftEmpty?.();
      setDraft(null);
    },
  };
}
