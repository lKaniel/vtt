import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { ChatMessage } from '@vtt/system-dnd5e';

// A game's chat on disk: the data folder's chat/<game>.jsonl, outside the
// game folder like the error log. Each line is a message as it was posted or
// last changed (a check filling in, an undone card), so writing is only ever
// an append; reading folds the lines back into one message per id, in the
// order they were first posted.

export class ChatFile {
  private writing: Promise<void> = Promise.resolve();
  private lines: string[] = [];

  /** `file`: where it is kept; none: only in memory (tests). */
  constructor(private readonly file?: string) {}

  /** Every message kept, each as it was last. */
  async load(): Promise<ChatMessage[]> {
    if (!this.file) return [];
    const text = await readFile(this.file, 'utf8').catch(() => '');
    const byId = new Map<string, ChatMessage>();
    for (const line of text.split('\n')) {
      const message = parsed(line);
      if (message) byId.set(message.id, message);
    }
    return [...byId.values()];
  }

  /** Writes these messages after what is being written now; those added meanwhile go in one write. */
  append(messages: readonly ChatMessage[]): void {
    if (!this.file || !messages.length) return;
    const file = this.file;
    const first = !this.lines.length;
    this.lines.push(...messages.map((m) => JSON.stringify(m)));
    if (!first) return;
    this.writing = this.writing.then(async () => {
      const text = this.lines.join('\n') + '\n';
      this.lines = [];
      await mkdir(dirname(file), { recursive: true });
      await appendFile(file, text);
    });
  }

  /** Waits until the chat is on disk. */
  async flush(): Promise<void> {
    await this.writing;
  }
}

function parsed(line: string): ChatMessage | undefined {
  if (!line.trim()) return undefined;
  try {
    const value = JSON.parse(line) as Partial<ChatMessage> | null;
    return value && typeof value.id === 'string' ? (value as ChatMessage) : undefined;
  } catch {
    return undefined;
  }
}
