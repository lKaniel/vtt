import { describe, expect, it } from 'vitest';
import { edgeScroll } from './drag.ts';

describe('edgeScroll', () => {
  const box = { top: 100, bottom: 600 };

  it('leaves the list still away from its edges', () => {
    expect(edgeScroll(box, 350)).toBe(0);
  });

  it('scrolls up near the top and down near the bottom, faster nearer the edge', () => {
    expect(edgeScroll(box, 140)).toBeLessThan(0);
    expect(edgeScroll(box, 100)).toBe(-16);
    expect(edgeScroll(box, 560)).toBeGreaterThan(0);
    expect(edgeScroll(box, 600)).toBe(16);
  });
});
