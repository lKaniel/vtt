import { describe, expect, it } from 'vitest';
import { leftColumnTop } from './hud-layout.ts';

const box = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});

describe('leftColumnTop', () => {
  it('starts under the top bar when the fight controls sit to the right of the column', () => {
    expect(leftColumnTop([box(8, 8, 670, 42), box(196, 56, 500, 44)], 186)).toBe(50);
  });

  it('starts under the fight controls when they wrap to the left edge (a narrow screen)', () => {
    expect(leftColumnTop([box(8, 8, 600, 42), box(8, 56, 600, 44)], 186)).toBe(100);
  });

  it('follows a top bar that has grown to two lines', () => {
    expect(leftColumnTop([box(8, 8, 500, 84), box(196, 98, 300, 44)], 186)).toBe(92);
  });

  it('is the top margin when nothing is up there', () => {
    expect(leftColumnTop([], 186)).toBe(8);
  });
});
