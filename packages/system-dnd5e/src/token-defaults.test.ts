import { describe, expect, it } from 'vitest';
import { toTokenDefaults, withTokenDefaults } from './token-defaults.ts';

// New token defaults: fill in what a new document leaves out; set them on an old one.

const d = { tokenOwnership: 'none', tokenName: 'owner', tokenBars: 'never' } as const;

describe('token defaults', () => {
  it('fill in only what a new document leaves out', () => {
    expect(withTokenDefaults({}, d)).toEqual({
      ownership: { default: 'none' },
      displayName: 'owner',
      displayBars: 'never',
    });
    const party = { ownership: { default: 'observer' as const }, displayBars: 'hover' as const };
    expect(withTokenDefaults(party, d)).toEqual({ ...party, displayName: 'owner' });
    const ana = { ownership: { default: 'limited' as const, ana: 'owner' as const } };
    expect(withTokenDefaults(ana, d).ownership).toEqual({ default: 'none', ana: 'owner' });
  });

  it('leave "always" out, as a missing mode means', () => {
    expect(withTokenDefaults({}, { ...d, tokenName: 'always', tokenBars: 'always' })).toEqual({
      ownership: { default: 'none' },
    });
    const old = { displayName: 'never' as const, displayBars: 'owner' as const };
    expect(toTokenDefaults(old, { ...d, tokenName: 'always' })).toEqual({
      ownership: { default: 'none' },
      displayBars: 'never',
    });
  });
});
