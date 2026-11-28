import { mkdir, mkdtemp, readFile, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GameHub } from './game-hub.ts';
import { FakeSocket, makeWorld } from '../test/fixtures.ts';

let dataDir: string;
let home: string;
let hub: GameHub;

const kaniel = { id: 'kaniel', name: 'Kaniel', role: 'gm' as const, color: '#e0b040' };

async function startHub(idleMs = 60_000): Promise<GameHub> {
  const h = new GameHub({ dataDir, home, idleMs, watch: false });
  await h.load();
  return h;
}

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'vtt-data-'));
  home = await makeWorld();
  hub = await startHub();
});

afterEach(async () => {
  await hub.close();
});

const exists = (path: string) =>
  stat(path).then(
    () => true,
    () => false,
  );

describe('the games on a server', () => {
  it('starts with the game folder the server was started with, at the top of the list', async () => {
    expect(hub.ids()).toEqual(['test']);
    expect(hub.homeId).toBe('test');
    expect(await hub.info('test')).toMatchObject({
      id: 'test',
      name: 'Test',
      system: 'dnd5e',
      rules: '2014',
    });
    expect(hub.isRunning('test')).toBe(false);
  });

  it('creates a game in its own folder, with its creator as GM and one empty scene', async () => {
    const id = await hub.create({ name: 'Lost Mine', system: 'dnd5e', rules: '2024' }, kaniel);
    expect(id).toBe('lost-mine');
    const dir = join(dataDir, 'games', 'lost-mine');
    const game = JSON.parse(await readFile(join(dir, 'game.json'), 'utf8')) as Record<string, unknown>;
    expect(game).toMatchObject({ id: 'lost-mine', name: 'Lost Mine', rules: '2024', system: 'dnd5e', format: 5 });
    expect(game.players).toEqual([kaniel]);
    const { store } = await hub.open(id);
    expect(store.sceneIds()).toEqual([game.scene]);
    // Its daylight follows the game clock.
    expect(store.docs.get('scenes', 'main')).toMatchObject({ darknessFollowsClock: true });
    expect(await hub.info(id)).toMatchObject({ players: [kaniel] });
    expect(await hub.create({ name: 'Lost Mine', system: 'dnd5e', rules: '2014' }, kaniel)).toBe('lost-mine-2');
  });

  it('refuses a game without a name or system', async () => {
    await expect(hub.create({ name: '', system: 'dnd5e', rules: '2014' }, kaniel)).rejects.toThrow(/name/);
  });

  it('runs each game on the system its game.json names', async () => {
    const { store } = await hub.open('test');
    expect(store.system.id).toBe('dnd5e');
    const dir = join(dataDir, 'games', 'odd');
    await mkdir(join(dir, 'scenes', 'main'), { recursive: true });
    const game = { id: 'odd', name: 'Odd', system: 'gurps', scene: 'main', players: [kaniel] };
    await writeFile(join(dir, 'game.json'), JSON.stringify(game));
    await writeFile(join(dir, 'scenes', 'main', 'scene.json'), '{}');
    await hub.close();
    hub = await startHub();
    expect(await hub.info('odd')).toMatchObject({ system: 'gurps' });
    await expect(hub.open('odd')).rejects.toThrow('This server has no "gurps" system.');
  });

  it('gives every game the packs installed in the data folder', async () => {
    await mkdir(join(dataDir, 'packs', 'forest'), { recursive: true });
    await writeFile(join(dataDir, 'packs', 'forest', 'pack.json'), JSON.stringify({ id: 'forest', name: 'Forest' }));
    await hub.close();
    hub = await startHub();
    const { store } = await hub.open('test');
    expect(store.packs?.list().map((p) => p.id)).toEqual(['forest']);
    expect(hub.packs.dir).toBe(join(dataDir, 'packs'));
  });

  it('finds the games made before, after a restart', async () => {
    const id = await hub.create({ name: 'Lost Mine', system: 'dnd5e', rules: '2014' }, kaniel);
    await hub.access.setPassword(id, 'kaniel', 'secret');
    await hub.close();
    hub = await startHub();
    expect(hub.ids()).toEqual(['test', 'lost-mine']);
    expect(hub.access.locked(id)).toEqual(['kaniel']);
  });

  it('loads a game once for everyone, and unloads it when the last player has left', async () => {
    await hub.close();
    hub = await startHub(10);
    const [a, b] = await Promise.all([hub.open('test'), hub.open('test')]);
    expect(a).toBe(b);
    const ws = new FakeSocket();
    hub.connect('test', ws.asWebSocket, a.store.world.players[0]!);
    expect((await hub.info('test')).online).toEqual(['gm']);
    expect((await hub.info('test')).lastPlayed).toBeGreaterThan(0);
    await new Promise((r) => setTimeout(r, 30));
    expect(hub.isRunning('test')).toBe(true);
    ws.close();
    await new Promise((r) => setTimeout(r, 30));
    expect(hub.isRunning('test')).toBe(false);
  });

  it('changes who is in a game, cleaning up after a removed member', async () => {
    const { store } = await hub.open('test');
    await hub.access.setPassword('test', 'bo', 'secret');
    await hub.setMembers(
      'test',
      store.world.players.filter((p) => p.id !== 'bo'),
    );
    expect((await hub.info('test')).players.map((p) => p.id)).toEqual(['gm', 'ana']);
    expect(hub.access.locked('test')).toEqual([]);
  });

  it('deletes a game made in the lobby, but never the one it was started with', async () => {
    const id = await hub.create({ name: 'Lost Mine', system: 'dnd5e', rules: '2014' }, kaniel);
    await hub.open(id);
    await hub.remove(id);
    expect(hub.ids()).toEqual(['test']);
    expect(await exists(join(dataDir, 'games', id))).toBe(false);
    await expect(hub.remove('test')).rejects.toThrow(/started with/);
    expect(await exists(join(home, 'game.json'))).toBe(true);
  });
});

describe('the error log of each game', () => {
  it('is kept in the data folder, and lasts while the game is closed', async () => {
    const running = await hub.open('test');
    running.errors.add({ source: 'browser', message: 'boom' });
    await hub.close();
    hub = await startHub();
    const again = await hub.open('test');
    expect(again.errors.entries).toEqual([expect.objectContaining({ message: 'boom' })]);
    expect(await exists(join(dataDir, 'errors', 'test.json'))).toBe(true);
  });

  it('gets the errors of the server itself, in every game that is open', async () => {
    const running = await hub.open('test');
    hub.serverError('a request for /api/games', new Error('disk full'));
    expect(running.errors.entries).toEqual([
      expect.objectContaining({ source: 'server', message: 'Error: disk full', where: 'a request for /api/games' }),
    ]);
  });

  it('goes with its game', async () => {
    const id = await hub.create({ name: 'Short Lived', system: 'dnd5e', rules: '2014' }, kaniel);
    (await hub.open(id)).errors.add({ source: 'server', message: 'x' });
    await hub.close();
    hub = await startHub();
    await hub.remove(id);
    expect(await exists(join(dataDir, 'errors', `${id}.json`))).toBe(false);
  });
});

describe('the chat of each game', () => {
  it('is kept in the data folder, and comes back when the game opens again', async () => {
    const running = await hub.open('test');
    const ws = new FakeSocket();
    running.game.connect(ws.asWebSocket, running.game.findPlayer('ana')!);
    ws.receive({ t: 'chat', text: 'remember me' });
    await hub.close();
    expect(await exists(join(dataDir, 'chat', 'test.jsonl'))).toBe(true);
    hub = await startHub();
    const again = new FakeSocket();
    const reopened = await hub.open('test');
    reopened.game.connect(again.asWebSocket, reopened.game.findPlayer('bo')!);
    expect(again.take('welcome')[0]?.chat.map((m) => m.text)).toEqual(['remember me']);
  });
});
