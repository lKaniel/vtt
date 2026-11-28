import { describe, expect, it } from 'vitest';
import { healthOf, srdFor, TokenSchema, viewToken } from './index.ts';
import type { Player } from '@vtt/shared';

const gm: Player = { id: 'gm', name: 'GM', role: 'gm', color: '#fff' };
const ana: Player = { id: 'ana', name: 'Ana', role: 'player', color: '#fff' };

const goblin = TokenSchema.parse({ id: 'g', name: 'Goblin', x: 0, y: 0, monster: 'goblin-warrior', hp: 4 });
const hero = TokenSchema.parse({
  id: 'h',
  name: 'Hero',
  x: 0,
  y: 0,
  ownership: { default: 'limited', ana: 'owner' },
  stats: { maxHp: 12 },
  inventory: [{ item: 'dagger', equipped: true }],
});

describe('healthOf', () => {
  it('describes hit points the way an onlooker would', () => {
    expect([10, 9, 5, 0].map((hp) => healthOf(hp, 10))).toEqual(['unhurt', 'hurt', 'bloodied', 'down']);
  });
});

describe('viewToken', () => {
  it('gives the GM and controllers the full sheet', () => {
    expect(viewToken(goblin, gm, srdFor('2024')).sheet).toMatchObject({ hp: 4, maxHp: 10 });
    expect(viewToken(hero, ana, srdFor('2024')).sheet?.attacks[0]?.name).toBe('Dagger');
  });

  it('tells controllers what their token perceives, from its monster too', () => {
    expect(viewToken(goblin, gm, srdFor('2024')).senses?.darkvision).toBe(60);
    expect(viewToken(goblin, ana, srdFor('2024')).senses).toBeUndefined();
  });

  it('hides stats from other players and tells them only how hurt it looks', () => {
    const seen = viewToken(goblin, ana, srdFor('2024'));
    expect(seen.sheet).toBeUndefined();
    expect(seen.health).toBe('bloodied');
    expect(seen).not.toHaveProperty('monster');
    expect(seen).not.toHaveProperty('hp');
    expect(seen).not.toHaveProperty('stats');
  });

  it("keeps what was made on someone else's sheet from other players", () => {
    const made = { ...hero, own: { items: [{ type: 'gear' as const, id: 'secret', name: 'Secret', weight: 0 }] } };
    const bob = { ...ana, id: 'bob' };
    expect(viewToken(made, bob, srdFor('2024'))).not.toHaveProperty('own');
    expect(viewToken(made, ana, srdFor('2024')).own?.items?.[0]?.name).toBe('Secret');
  });

  it("keeps someone else's purse from other players", () => {
    const rich = { ...hero, currency: { gp: 120 } };
    expect(viewToken(rich, { ...ana, id: 'bob' }, srdFor('2024'))).not.toHaveProperty('currency');
    expect(viewToken(rich, ana, srdFor('2024')).currency?.gp).toBe(120);
  });

  it("keeps someone else's biography from other players", () => {
    const told = { ...hero, biography: 'Born in a ditch.' };
    expect(viewToken(told, { ...ana, id: 'bob' }, srdFor('2024'))).not.toHaveProperty('biography');
    expect(viewToken(told, ana, srdFor('2024')).biography).toBe('Born in a ditch.');
  });

  it('adds nothing to tokens without stats', () => {
    const tree = TokenSchema.parse({ id: 'tree', name: 'Tree', x: 0, y: 0 });
    expect(viewToken(tree, ana, srdFor('2024'))).toEqual(tree);
  });

  it("shows everyone the monster's painted token without telling them which monster it is", () => {
    const srd = srdFor('2024');
    const painted = { ...srd.monsters.get('goblin-warrior')!, img: '/art/tokens/goblin.webp' };
    const unpainted = { ...srd.monsters.get('goblin-warrior')!, img: undefined };
    const content = { ...srd, monsters: new Map([['goblin-warrior', painted]]) };
    const plain = { ...srd, monsters: new Map([['goblin-warrior', unpainted]]) };
    expect(viewToken(goblin, ana, content)).toMatchObject({ art: '/art/tokens/goblin.webp' });
    expect(viewToken(goblin, gm, content)).toMatchObject({ art: '/art/tokens/goblin.webp' });
    expect(viewToken(goblin, ana, plain)).not.toHaveProperty('art');
  });

  it('shows what is in a pile to everyone, unless it is locked', () => {
    const pile = { id: 'p', name: 'Chest', x: 0, y: 0, inventory: [{ item: 'dagger' }], currency: { gp: 3 } };
    const open = viewToken(TokenSchema.parse({ ...pile, pile: {} }), ana, srdFor('2024'));
    expect(open).toMatchObject({ inventory: [{ item: 'dagger' }], currency: { gp: 3 } });
    const shut = viewToken(TokenSchema.parse({ ...pile, pile: { locked: true } }), ana, srdFor('2024'));
    expect(shut).not.toHaveProperty('inventory');
    expect(shut).not.toHaveProperty('currency');
    expect(viewToken(TokenSchema.parse({ ...pile, pile: { locked: true } }), gm, srdFor('2024'))).toHaveProperty(
      'inventory',
    );
  });
});

describe('auras in view', () => {
  it('show everyone who sees a paladin the aura around them', () => {
    const kara = TokenSchema.parse({
      id: 'k',
      name: 'Kara',
      x: 0,
      y: 0,
      stats: { class: 'paladin', level: 6, abilities: { cha: 16 } },
    });
    expect(viewToken(kara, ana, srdFor('2014')).auras).toEqual([
      { name: 'Aura of Protection', radius: 10, who: 'allies' },
    ]);
    expect(viewToken(hero, ana, srdFor('2014')).auras).toBeUndefined();
  });
});

describe('a fallen creature', () => {
  const at = (token: object) => TokenSchema.parse({ ...goblin, ...token });
  const pc = (deathSaves?: object) =>
    TokenSchema.parse({ ...hero, ownership: { default: 'limited' }, hp: 0, ...(deathSaves && { deathSaves }) });

  it('tells everyone a monster at 0 is dead, a character dying, stable or dead', () => {
    for (const who of [gm, ana]) {
      expect(viewToken(at({ hp: 0 }), who, srdFor('2024')).fallen).toBe('dead');
      expect(viewToken(at({ hp: 3 }), who, srdFor('2024')).fallen).toBeUndefined();
      expect(viewToken(pc(), who, srdFor('2024')).fallen).toBe('dying');
      expect(viewToken(pc({ successes: 3, failures: 0, stable: true }), who, srdFor('2024')).fallen).toBe('stable');
      expect(viewToken(pc({ successes: 0, failures: 3 }), who, srdFor('2024')).fallen).toBe('dead');
    }
  });
});
