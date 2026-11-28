import { type RefObject, useCallback, useLayoutEffect, useRef } from 'react';
import type { Session } from '../session/session.ts';

// The chat log's scrolling: a new message brings the log to the bottom;
// near the top it asks for the older page, and keeps the same message in
// view when that page goes in front.

/** How close to the top (px) the log asks for older messages. */
const NEAR_TOP = 80;

/** The log's element and its scroll handler. */
export function useChatScroll(session: Session): { list: RefObject<HTMLDivElement | null>; onScroll: () => void } {
  const list = useRef<HTMLDivElement>(null);
  const before = useRef(0);
  const first = session.chat[0]?.id;
  const last = session.chat.at(-1)?.id;

  useLayoutEffect(() => {
    const el = list.current;
    if (!el || !before.current) return;
    el.scrollTo({ top: el.scrollTop + el.scrollHeight - before.current });
    before.current = 0;
  }, [first]);

  useLayoutEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [last]);

  const onScroll = useCallback(() => {
    const el = list.current;
    if (!el || el.scrollTop > NEAR_TOP || !session.chatHistory.more) return;
    before.current = el.scrollHeight;
    session.chatHistory.older();
  }, [session]);
  return { list, onScroll };
}
