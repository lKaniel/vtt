import type { Edition } from '@vtt/system-dnd5e';
import type { Session } from '../session/session.ts';
import { gameContent } from './content.ts';

// Ids a new homebrew item or spell must not take: another homebrew
// document's, or one the game's content already has in either edition, so
// a campaign "Dagger" never stands in for the book's on every sheet.

const EDITIONS: readonly Edition[] = ['2014', '2024'];

/** Whether `id` is spoken for, as a homebrew document or a `kind` the game knows. */
export function homebrewIdTaken(session: Session, kind: 'item' | 'spell'): (id: string) => boolean {
  return (id) => !!session.docs.get('homebrew', id) || EDITIONS.some((e) => gameContent(e)[`${kind}s`].has(id));
}
