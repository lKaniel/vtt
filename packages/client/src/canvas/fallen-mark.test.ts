import { describe, expect, it } from 'vitest';
import { fallenLook } from './fallen-mark.ts';

describe('fallenLook', () => {
  it('greys the dead under a skull, rings the dying under a cross, crosses the stable', () => {
    expect(fallenLook('dead')).toEqual({ shade: true, ring: false, sign: 'skull' });
    expect(fallenLook('dying')).toEqual({ shade: false, ring: true, sign: 'cross' });
    expect(fallenLook('stable')).toEqual({ shade: false, ring: false, sign: 'cross' });
    expect(fallenLook(undefined)).toEqual({ shade: false, ring: false });
  });
});
