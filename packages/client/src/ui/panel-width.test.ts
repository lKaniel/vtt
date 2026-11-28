import { describe, expect, it } from 'vitest';
import { fitPanelWidth } from './panel-width.ts';

describe('fitPanelWidth', () => {
  it('keeps the panel between its least and most widths', () => {
    expect(fitPanelWidth(100, 1920)).toBe(280);
    expect(fitPanelWidth(500, 1920)).toBe(500);
    expect(fitPanelWidth(2000, 1920)).toBe(720);
  });

  it('never takes more than half a small screen', () => {
    expect(fitPanelWidth(700, 1024)).toBe(512);
    expect(fitPanelWidth(700, 400)).toBe(280);
  });
});
