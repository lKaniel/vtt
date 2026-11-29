import { describe, expect, it } from 'vitest';
import { suggestKey } from './suggest-keys.ts';

describe('keys in a field with suggestions', () => {
  it('walks the list round its ends', () => {
    expect(suggestKey('ArrowDown', 2, 3)).toEqual({ move: 0 });
    expect(suggestKey('ArrowUp', 0, 3)).toEqual({ move: 2 });
  });

  it('takes the lit one on Enter or Tab and shuts on Escape', () => {
    expect(suggestKey('Enter', 1, 3)).toEqual({ pick: 1 });
    expect(suggestKey('Tab', 0, 3)).toEqual({ pick: 0 });
    expect(suggestKey('Escape', 0, 3)).toEqual({ close: true });
  });

  it('leaves typing and an empty list alone', () => {
    expect(suggestKey('a', 0, 3)).toBeUndefined();
    expect(suggestKey('Enter', 0, 0)).toBeUndefined();
  });
});
