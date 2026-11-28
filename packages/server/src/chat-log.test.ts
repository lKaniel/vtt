import { describe, expect, it } from 'vitest';
import type { ChatMessage, ServerMessage } from '@vtt/system-dnd5e';
import { ChatLog } from './chat-log.ts';

const card = (text: string): ChatMessage => ({ id: 'c', time: 0, from: 'Combat', color: '#fff', text });

describe('chat log', () => {
  it('replaces an updated card and sends it again', () => {
    const sent: ServerMessage[] = [];
    const seat = { player: { id: 'gm', name: 'GM', color: '#fff', role: 'gm' as const } };
    const log = new ChatLog(
      () => [seat],
      (_, msg) => sent.push(msg),
    );
    log.post(card('Roll Perception'));
    log.update(card('Roll Perception: 14'));
    expect(log.all.map((m) => m.text)).toEqual(['Roll Perception: 14']);
    expect(sent).toHaveLength(2);
    log.update({ ...card('New'), id: 'd' });
    expect(log.all).toHaveLength(2);
  });
});

describe('chat log and disguises', () => {
  it('names a creature in disguise by the name it goes by', () => {
    const sent: ServerMessage[] = [];
    const seat = { player: { id: 'bo', name: 'Bo', color: '#fff', role: 'player' as const } };
    const bram = { name: 'Bram', looks: [{ id: 'm', label: 'Merchant', name: 'Old Tobin' }], look: 'm' };
    const log = new ChatLog(
      () => [seat],
      (_, msg) => sent.push(msg),
      () => [bram],
    );
    log.post({ ...card('Bram hits the goblin'), from: 'Bram' });
    expect(log.all[0]).toMatchObject({ text: 'Old Tobin hits the goblin', from: 'Old Tobin' });
  });
});

describe('chat history', () => {
  const gm = { player: { id: 'gm', name: 'GM', color: '#fff', role: 'gm' as const } };
  const bo = { player: { id: 'bo', name: 'Bo', color: '#fff', role: 'player' as const } };
  const many = (log: ChatLog<typeof gm | typeof bo>, n: number) => {
    for (let i = 0; i < n; i++) log.post({ ...card(`m${i}`), id: `m${i}` });
  };

  it('keeps every message, and hands out pages of what a seat may read, newest last', () => {
    const log = new ChatLog<typeof gm | typeof bo>(
      () => [],
      () => undefined,
    );
    many(log, 250);
    log.post({ ...card('secret'), id: 'gm-only', mode: 'gm' });
    expect(log.all).toHaveLength(251);
    const last = log.page(bo.player, undefined, 100);
    expect(last.messages.map((m) => m.id).at(-1)).toBe('m249');
    expect(last.messages).toHaveLength(100);
    expect(last.more).toBe(true);
    const older = log.page(bo.player, 'm150', 100);
    expect(older.messages.map((m) => m.id)).toEqual(Array.from({ length: 100 }, (_, i) => `m${i + 50}`));
    expect(log.page(bo.player, 'm50', 100)).toMatchObject({ more: false });
    expect(log.page(gm.player, undefined, 1).messages[0]?.id).toBe('gm-only');
  });

  it('tells its keeper each message as it is posted, changed or undone, and starts from what was kept', () => {
    const kept: string[] = [];
    const log = new ChatLog(
      () => [],
      () => undefined,
    );
    log.restore({
      messages: [card('old')],
      keep: (changed) => kept.push(...changed.map((m) => `${m.id}:${m.text}${m.undone ? ':undone' : ''}`)),
    });
    log.post({ ...card('new'), id: 'n' });
    log.update(card('old, changed'));
    log.undone(['n'], true);
    expect(kept).toEqual(['n:new', 'c:old, changed', 'n:new:undone']);
    expect(log.all.map((m) => m.id)).toEqual(['c', 'n']);
  });
});
