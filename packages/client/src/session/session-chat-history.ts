import type { ChatMessage, ClientMessage, ServerMessage } from '@vtt/system-dnd5e';
import type { SessionPart } from './session-part.ts';

// The chat's older pages (the server keeps every message): the log asks for
// the page before its oldest message as it scrolls up, and the page goes in
// front of what it has. Cards the GM undoes are marked here too.

/** What the history needs of the session. */
export interface ChatHost {
  chat: ChatMessage[];
  send(msg: ClientMessage): void;
}

export class ChatHistory implements SessionPart {
  /** Older messages may be left on the server. */
  more = true;
  private asking = false;

  constructor(private readonly s: ChatHost) {}

  /** Asks for the page before the oldest message shown, unless one is on its way or none is left. */
  older(): void {
    const oldest = this.s.chat[0];
    if (!oldest || !this.more || this.asking) return;
    this.asking = true;
    this.s.send({ t: 'chatOlder', before: oldest.id });
  }

  receive(msg: ServerMessage): boolean | undefined {
    if (msg.t === 'chatUndone') return this.undone(msg.ids, msg.undone);
    if (msg.t !== 'chatOlder') return undefined;
    this.asking = false;
    this.more = msg.more;
    const have = new Set(this.s.chat.map((m) => m.id));
    this.s.chat = [...msg.messages.filter((m) => !have.has(m.id)), ...this.s.chat];
    return true;
  }

  /** The GM undid (or redid) the action these cards report. */
  private undone(ids: readonly string[], undone: boolean): true {
    this.s.chat = this.s.chat.map((m) => (ids.includes(m.id) ? { ...m, undone: undone || undefined } : m));
    return true;
  }

  welcome(): void {
    this.more = true;
    this.asking = false;
  }
}
