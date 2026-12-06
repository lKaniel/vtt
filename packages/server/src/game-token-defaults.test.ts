import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Game } from './game.ts';
import { GameStore } from './store/game-store.ts';
import { FakeSocket, makeWorld } from './test/fixtures.ts';

// New token defaults (the GM's game settings): every new actor and token
// starts hidden from other players' sheets, with no bars and its name for
// owners only, unless the GM picks otherwise; one button sets them on
// everything already in the game. Hero is Ana's, a linked token of its actor.

let store: GameStore;
let game: Game;

beforeEach(async () => {
  store = new GameStore(await makeWorld());
  await store.load();
  game = new Game(store, { rng: () => 0.5 });
});

afterEach(async () => {
  await store.flush();
});

function seat(playerId: string): FakeSocket {
  const ws = new FakeSocket();
  game.connect(ws.asWebSocket, game.findPlayer(playerId)!);
  ws.take('welcome');
  return ws;
}

const errors = (ws: FakeSocket) => ws.take('error').map((e) => e.message);
const LOOK = { displayName: 'owner', displayBars: 'never' } as const;

describe('new token defaults', () => {
  it('gives a new actor, a placed monster and a created actor document the defaults', () => {
    const gm = seat('gm');
    gm.receive({ t: 'saveActor', actor: { id: 'wolf', name: 'Wolf', size: 1, color: '#888888', speed: 40 } });
    gm.receive({ t: 'spawn', from: { kind: 'monster', id: 'goblin', rules: '2014' }, at: [720, 480] });
    const doc = { id: 'bear', rev: 0, type: 'actor', name: 'Bear', size: 2, color: '#553311', speed: 40 };
    gm.receive({ t: 'ops', txn: 't', ops: [{ op: 'create', coll: 'actors', doc }] });
    expect(errors(gm)).toEqual([]);
    expect(store.actors.get('wolf')).toMatchObject({ ...LOOK, ownership: { default: 'none' } });
    expect(store.actors.get('bear')).toMatchObject({ ...LOOK, ownership: { default: 'none' } });
    const placed = [...store.tokens.values()].find((t) => t.name.startsWith('Goblin') && t.id !== 'goblin');
    expect(placed).toMatchObject({ ...LOOK, ownership: { default: 'none' } });
  });

  it('keeps what the GM picked in the settings, and what an edited actor already has', () => {
    const gm = seat('gm');
    gm.receive({
      t: 'gameSettings',
      settings: { tokenOwnership: 'observer', tokenName: 'always', tokenBars: 'owner' },
    });
    gm.receive({ t: 'saveActor', actor: { id: 'wolf', name: 'Wolf', size: 1, color: '#888888', speed: 40 } });
    expect(errors(gm)).toEqual([]);
    const wolf = store.actors.get('wolf')!;
    expect(wolf).toMatchObject({ displayBars: 'owner', ownership: { default: 'observer' } });
    expect(wolf.displayName).toBeUndefined();
    gm.receive({ t: 'saveActor', actor: { ...wolf, displayBars: 'always' } });
    expect(store.actors.get('wolf')!.displayBars).toBe('always');
  });

  it('sets the defaults on every actor and token already in the game, keeping who plays what', () => {
    const gm = seat('gm');
    gm.receive({ t: 'applyTokenDefaults' });
    expect(errors(gm)).toEqual([]);
    for (const actor of store.actors.values()) expect(actor).toMatchObject({ ...LOOK, ownership: { default: 'none' } });
    for (const token of store.tokens.values()) expect(token).toMatchObject(LOOK);
    expect(store.tokens.get('hero')!.ownership).toMatchObject({ default: 'none', ana: 'owner' });
  });

  it('links new creatures to their actor unless the GM turns it off; owned ones stay linked', () => {
    const gm = seat('gm');
    const wolf = { id: 'wolf', name: 'Wolf', size: 1, color: '#888888', speed: 40 };
    gm.receive({ t: 'saveActor', actor: wolf });
    expect(store.actors.get('wolf')!.linked).toBeUndefined();
    gm.receive({ t: 'gameSettings', settings: { tokenLinked: 'off' } });
    gm.receive({ t: 'saveActor', actor: { ...wolf, id: 'wolf-2' } });
    const pet = { ...wolf, id: 'pet', ownership: { default: 'none', ana: 'owner' } };
    gm.receive({ t: 'saveActor', actor: pet });
    expect(errors(gm)).toEqual([]);
    expect(store.actors.get('wolf-2')!.linked).toBe(false);
    expect(store.actors.get('pet')!.linked).toBeUndefined();
    gm.receive({ t: 'spawn', from: { kind: 'actor', id: 'wolf-2' }, at: [950, 950] });
    expect(errors(gm)).toEqual([]);
    const placed = [...store.tokens.values()].find((t) => t.actor === 'wolf-2');
    expect(placed?.linked).toBe(false);
  });

  it('is the GM’s alone', () => {
    const ana = seat('ana');
    ana.receive({ t: 'applyTokenDefaults' });
    expect(errors(ana)).toEqual(['Only the GM can do that']);
  });
});
