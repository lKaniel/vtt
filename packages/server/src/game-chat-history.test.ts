import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Game } from './game.ts';
import { GameStore } from './store/game-store.ts';
import { FakeSocket, makeWorld } from './test/fixtures.ts';

// The whole chat history: a seat joins with the latest page and asks for
// older pages as it scrolls up, each only what that seat may read.

let store: GameStore;
let game: Game;

beforeEach(async () => {
  store = new GameStore(await makeWorld());
  await store.load();
  game = new Game(store);
});

afterEach(async () => {
  await store.flush();
});

function seat(playerId: string): FakeSocket {
  const ws = new FakeSocket();
  game.connect(ws.asWebSocket, game.findPlayer(playerId)!);
  return ws;
}

describe('chat history', () => {
  it('sends the latest page on joining, and older pages on asking', () => {
    const ana = seat('ana');
    for (let i = 0; i < 130; i++) ana.receive({ t: 'chat', text: `line ${i}` });
    const bo = seat('bo');
    const page = bo.take('welcome')[0]!.chat;
    expect(page).toHaveLength(100);
    expect(page.at(-1)?.text).toBe('line 129');
    bo.receive({ t: 'chatOlder', before: page[0]!.id });
    const [older] = bo.take('chatOlder');
    expect(older?.messages.map((m) => m.text)).toEqual(Array.from({ length: 30 }, (_, i) => `line ${i}`));
    expect(older?.more).toBe(false);
  });
});
