import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '@vtt/system-dnd5e';
import { ChatFile } from './chat-file.ts';

// A game's chat on disk: one line per message as it was posted or changed,
// read back in the order they were first posted, each as it was last.

const card = (id: string, text: string): ChatMessage => ({ id, time: 0, from: 'Ana', color: '#fff', text });

describe('the chat file', () => {
  it('keeps every message and its last version, in order', async () => {
    const file = join(await mkdtemp(join(tmpdir(), 'chat-')), 'chat', 'game.jsonl');
    const chat = new ChatFile(file);
    await chat.load();
    chat.append([card('a', 'one'), card('b', 'two')]);
    chat.append([card('a', 'one, changed')]);
    await chat.flush();
    expect((await readFile(file, 'utf8')).trim().split('\n')).toHaveLength(3);
    const again = new ChatFile(file);
    expect((await again.load()).map((m) => m.text)).toEqual(['one, changed', 'two']);
  });

  it('starts empty with no file, and skips a broken line', async () => {
    const file = join(await mkdtemp(join(tmpdir(), 'chat-')), 'game.jsonl');
    expect(await new ChatFile(file).load()).toEqual([]);
    const chat = new ChatFile(file);
    chat.append([card('a', 'one')]);
    await chat.flush();
    const { appendFile } = await import('node:fs/promises');
    await appendFile(file, '{"id": broken\n');
    expect((await new ChatFile(file).load()).map((m) => m.id)).toEqual(['a']);
  });
});
