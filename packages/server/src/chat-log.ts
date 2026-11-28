import { randomUUID } from 'node:crypto';
import { chatFor, type Player, type RollMode, withMode } from '@vtt/shared';
import { type ChatMessage, disguiseText, type ServerMessage, type Token } from '@vtt/system-dnd5e';
import { chatMessage } from './actions/chat-command.ts';

// The game's chat: every message, sent to everyone allowed to read each one,
// and cards the game itself posts (initiative, attacks, time). Its keeper
// (chat-file.ts) writes each new or changed message to disk; a seat gets the
// latest page when it joins and older pages as it scrolls up.

/** How many messages a page of history holds. */
const CHAT_PAGE = 100;

type Wearer = Pick<Token, 'name' | 'looks' | 'look'>;

/** Every string in `value` with disguised creatures named as they go by (disguise.ts). */
function disguiseAll(value: unknown, tokens: readonly Wearer[]): unknown {
  if (typeof value === 'string') return disguiseText(value, tokens);
  if (Array.isArray(value)) return value.map((v) => disguiseAll(v, tokens));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, disguiseAll(v, tokens)]));
}

interface Seat {
  player: Player;
  /** Who sees its rolls (see roll-modes.ts); none: everyone. */
  rollMode?: RollMode;
}

/** The chat kept on disk (chat-file.ts): what it held, and where new and changed messages go. */
export interface KeptChat {
  messages: readonly ChatMessage[];
  keep: (changed: readonly ChatMessage[]) => void;
}

export class ChatLog<C extends Seat> {
  private messages: ChatMessage[] = [];
  /** Hears each message as it is posted or changed, to keep it (chat-file.ts). */
  keep: (changed: readonly ChatMessage[]) => void = () => undefined;

  constructor(
    private seats: () => Iterable<C>,
    private send: (seat: C, msg: ServerMessage) => void,
    /** The creatures that may be in disguise: the chat calls them by the name they go by. */
    private wearers: () => Iterable<Wearer> = () => [],
  ) {}

  /** `message` with disguised creatures named as everyone at the table knows them. */
  private disguise(message: ChatMessage): ChatMessage {
    const worn = [...this.wearers()].filter((t) => t.look);
    return worn.length ? (disguiseAll(message, worn) as ChatMessage) : message;
  }

  get all(): readonly ChatMessage[] {
    return this.messages;
  }

  /** Starts from the messages kept on disk, and keeps the new ones there; none: only in memory. */
  restore(kept: KeptChat | undefined): void {
    if (!kept) return;
    this.messages = [...kept.messages];
    this.keep = kept.keep;
  }

  /**
   * Up to `size` of the messages `player` may read from before the one with
   * id `before` (none: the newest), oldest first, and whether older ones are left.
   */
  page(player: Player, before?: string, size = CHAT_PAGE): { messages: ChatMessage[]; more: boolean } {
    const end = before === undefined ? this.messages.length : this.messages.findIndex((m) => m.id === before);
    if (end < 0) return { messages: [], more: false };
    const out: ChatMessage[] = [];
    let i = end - 1;
    for (; i >= 0 && out.length < size; i--) {
      const shown = chatFor(this.messages[i]!, player);
      if (shown) out.push(shown);
    }
    const more = this.messages.slice(0, i + 1).some((m) => chatFor(m, player));
    return { messages: out.toReversed(), more };
  }

  /** What a player typed; a message (thrown) when it can't be read. */
  say(seat: C, text: string): void {
    if (text) this.post(chatMessage(seat.player, text, seat.rollMode));
  }

  /** Adds a message to the log and sends each seat what it may read of it (see roll-modes.ts). */
  post(sent: ChatMessage): void {
    const message = this.disguise(sent);
    this.messages.push(message);
    this.keep([message]);
    this.broadcast(message);
  }

  /** A card changed (a check request filling in): everyone allowed to read it gets it again. */
  update(sent: ChatMessage): void {
    const message = this.disguise(sent);
    const at = this.messages.findIndex((m) => m.id === message.id);
    if (at < 0) return this.post(sent);
    this.messages[at] = message;
    this.keep([message]);
    this.broadcast(message);
  }

  private broadcast(message: ChatMessage): void {
    for (const other of this.seats()) {
      const shown = chatFor(message, other.player);
      if (shown) this.send(other, { t: 'chat', message: shown });
    }
  }

  /** The GM undid (or redid) the action these cards report. */
  undone(ids: string[], undone: boolean): void {
    const marked = this.messages.filter((m) => ids.includes(m.id));
    for (const m of marked) m.undone = undone || undefined;
    this.keep(marked);
    for (const c of this.seats()) this.send(c, { t: 'chatUndone', ids, undone });
  }
}

/** A card of an action `seat` is taking (none: the game's own): shown as that seat rolls (see roll-modes.ts). */
export function actedBy(card: ChatMessage, seat: Seat | undefined): ChatMessage {
  if (!seat) return card;
  return card.mode ? { ...card, by: seat.player.id } : withMode(card, seat.rollMode ?? 'public', seat.player.id);
}

/** A chat card from the game itself, part of the action being recorded. */
export function gameCard(text: string, gmOnly = false): ChatMessage {
  return {
    id: randomUUID(),
    time: Date.now(),
    from: 'Combat',
    color: '#c8b48a',
    text,
    ...(gmOnly && { mode: 'gm' as const }),
  };
}
