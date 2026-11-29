import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MAP_CURSORS, themeCursors } from './cursors.ts';

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(resolve(here, '../index.css'), 'utf8');
const declared = [
  ...css.matchAll(/--cursor-([a-z-]+):\s*url\('\/art\/cursors\/([a-z-]+)\.svg'\)\s+(\d+)\s+(\d+),\s*([a-z-]+);/g),
];

describe('themed cursors', () => {
  it('declares each cursor with a picture that exists, a hotspot inside it and the native one behind', () => {
    expect(declared.length).toBeGreaterThanOrEqual(16);
    for (const [, name, file, x, y, native] of declared) {
      expect(file).toBe(name);
      // The attack sword has no native twin: the browser's crosshair stands in.
      expect(native).toBe(name === 'attack' ? 'crosshair' : name);
      expect(existsSync(resolve(here, `../../public/art/cursors/${file}.svg`))).toBe(true);
      expect(Number(x)).toBeLessThan(32);
      expect(Number(y)).toBeLessThan(32);
    }
  });

  it('has a themed cursor for every one the map uses', () => {
    const names = declared.map((d) => d[1]);
    for (const name of MAP_CURSORS) expect(names).toContain(name);
  });

  it('makes the map canvas show the themed cursors', () => {
    const events = { cursorStyles: { default: 'inherit', pointer: 'pointer' } as Record<string, string> };
    themeCursors(events);
    expect(events.cursorStyles.pointer).toBe('var(--cursor-pointer)');
    expect(events.cursorStyles.crosshair).toBe('var(--cursor-crosshair)');
    expect(events.cursorStyles.attack).toBe('var(--cursor-attack)');
    // The canvas inherits the page's themed arrow.
    expect(events.cursorStyles.default).toBe('inherit');
  });
});
