import { describe, expect, it } from 'vitest';
import type { ChatMessage, ClientMessage } from '@vtt/system-dnd5e';
import { ChatHistory } from './session-chat-history.ts';

// Older chat, a page at a time as the log scrolls up.

const card = (id: string): ChatMessage => ({ id, time: 0, from: 'Ana', color: '#fff', text: id });

function host(chat: ChatMessage[]) {
  const sent: ClientMessage[] = [];
  return { chat, sent, send: (msg: ClientMessage) => sent.push(msg) };
}

describe('chat history', () => {
  it('asks once for the page before the oldest message, and puts it in front', () => {
    const h = host([card('c'), card('d')]);
    const history = new ChatHistory(h);
    history.older();
    history.older();
    expect(h.sent).toEqual([{ t: 'chatOlder', before: 'c' }]);
    expect(history.receive({ t: 'chatOlder', messages: [card('a'), card('b'), card('c')], more: false })).toBe(true);
    expect(h.chat.map((m) => m.id)).toEqual(['a', 'b', 'c', 'd']);
    history.older();
    expect(h.sent).toHaveLength(1);
  });

  it('asks again after the table starts over', () => {
    const h = host([card('c')]);
    const history = new ChatHistory(h);
    history.receive({ t: 'chatOlder', messages: [], more: false });
    history.welcome();
    history.older();
    expect(h.sent).toEqual([{ t: 'chatOlder', before: 'c' }]);
    expect(history.receive({ t: 'paused', on: true })).toBeUndefined();
  });
});
