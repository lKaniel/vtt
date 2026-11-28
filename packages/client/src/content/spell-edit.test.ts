import { describe, expect, it } from 'vitest';
import { SpellSchema } from '@vtt/system-dnd5e';
import { landingOf, setArea, setEffect, setLanding, setUpcast, setZone, toggleIn } from './spell-edit.ts';

// The homemade spell editor's changes (ui/own/SpellForm.tsx): each one
// gives back a spell the schema still takes, with empty fields left out.

const blank = SpellSchema.parse({
  id: 'glare',
  name: 'Glare',
  level: 1,
  school: 'evocation',
  castingTime: 'action',
  range: 60,
});

describe('a homemade spell area', () => {
  it('starts each shape at a sensible size and takes the area away with no shape', () => {
    expect(setArea(blank, { shape: 'sphere' }).area).toEqual({ shape: 'sphere', size: 20, width: 5 });
    expect(setArea(blank, { shape: 'cone' }).area).toMatchObject({ shape: 'cone', size: 15 });
    expect(setArea(blank, { shape: 'line' }).area).toMatchObject({ shape: 'line', size: 30, width: 5 });
    const ball = setArea(blank, { shape: 'sphere' });
    expect(setArea(ball, { size: 40 }).area).toMatchObject({ shape: 'sphere', size: 40 });
    const zoned = setZone(ball, true);
    const none = setArea(zoned, { shape: undefined });
    expect(none.area).toBeUndefined();
    expect(none.zone).toBeUndefined();
    expect(SpellSchema.safeParse(ball).success).toBe(true);
  });

  it('keeps a lasting area that hits on casting unless told not to', () => {
    const ball = setArea(blank, { shape: 'sphere' });
    expect(setZone(ball, true).zone).toEqual({ onCast: true });
    expect(setZone(ball, true, { onCast: false }).zone).toEqual({ onCast: false });
    expect(setZone(ball, false).zone).toBeUndefined();
  });
});

describe('how a homemade spell lands', () => {
  it('switches between an attack, a save and no roll, keeping half damage on a save', () => {
    const save = setLanding(blank, 'save-dex');
    expect(save.save).toEqual({ ability: 'dex', onSave: 'half', onCast: true });
    expect(landingOf(save)).toBe('save-dex');
    const con = setLanding({ ...save, save: { ...save.save!, onSave: 'none' } }, 'save-con');
    expect(con.save).toMatchObject({ ability: 'con', onSave: 'none' });
    const melee = setLanding(con, 'attack-melee');
    expect(melee).toMatchObject({ attack: 'melee' });
    expect(melee.save).toBeUndefined();
    expect(landingOf(setLanding(melee, ''))).toBe('');
  });
});

describe('upcasting and the effect', () => {
  it('drops empty upcast fields and the upcast when nothing is left', () => {
    const up = setUpcast(blank, { damage: '1d6', targets: 0 });
    expect(up.upcast).toEqual({ damage: '1d6' });
    expect(setUpcast(up, { damage: '' }).upcast).toBeUndefined();
  });

  it('merges effect fields, leaving empty lists and blank values out', () => {
    const fx = setEffect(blank, { conditions: ['blinded'], rounds: 10, name: '' });
    expect(fx.effect).toEqual({ conditions: ['blinded'], rounds: 10 });
    const more = setEffect(fx, { repeatSave: true, conditions: [] });
    expect(more.effect).toEqual({ rounds: 10, repeatSave: true });
    expect(setEffect(more, { rounds: undefined, repeatSave: false }).effect).toBeUndefined();
    expect(SpellSchema.safeParse(fx).success).toBe(true);
  });

  it('toggles a value in a list', () => {
    expect(toggleIn(['v'], 's', true)).toEqual(['v', 's']);
    expect(toggleIn(['v', 's'], 'v', false)).toEqual(['s']);
    expect(toggleIn(['v'], 'v', true)).toEqual(['v']);
  });
});
