import type { DisplayMode, Level, Ownership } from '@vtt/shared';
import type { GameSettings } from './game-settings.ts';

// What a new actor or token starts with, from the GM's game settings: the
// level everyone has on it and when its name and bars show. A missing
// display mode means "always", so that one is left out. With linking off,
// a new creature no seat owns starts unlinked, like a monster.

/** The fields the defaults fill in. */
export interface DefaultedLook {
  ownership?: Ownership;
  displayName?: DisplayMode;
  displayBars?: DisplayMode;
  linked?: boolean;
}

type Defaults = Pick<GameSettings, 'tokenOwnership' | 'tokenName' | 'tokenBars' | 'tokenLinked'>;

const mode = (m: DisplayMode) => (m === 'always' ? undefined : m);

/** `ownership` with everyone at `level`, keeping each seat's own. */
export function withEveryone(ownership: Ownership | undefined, level: Level): Ownership {
  return { ...ownership, default: level };
}

/** A new document with the defaults where it says nothing (an ownership left at the plain "limited" counts as nothing). */
export function withTokenDefaults<T extends DefaultedLook>(doc: T, d: Defaults): T {
  const plain = !doc.ownership || doc.ownership.default === 'limited';
  const ownership = plain ? withEveryone(doc.ownership, d.tokenOwnership) : doc.ownership;
  const look = withModes(
    { ...doc, ownership },
    doc.displayName ?? mode(d.tokenName),
    doc.displayBars ?? mode(d.tokenBars),
  );
  return unlinks(doc, d) ? { ...look, linked: false } : look;
}

/** Whether a new document starts unlinked: linking is off, it says nothing, and no seat owns it. */
function unlinks(doc: DefaultedLook, d: Defaults): boolean {
  if (d.tokenLinked === 'on' || doc.linked !== undefined) return false;
  return !Object.entries(doc.ownership ?? {}).some(([seat, level]) => seat !== 'default' && level === 'owner');
}

/** An existing document set to the defaults: everyone's level and both display modes, whatever they were. */
export function toTokenDefaults<T extends DefaultedLook>(doc: T, d: Defaults): T {
  const ownership = withEveryone(doc.ownership, d.tokenOwnership);
  return withModes({ ...doc, ownership }, mode(d.tokenName), mode(d.tokenBars));
}

/** `doc` showing its name and bars in these modes; none: always (left out). */
function withModes<T extends DefaultedLook>(doc: T, name: DisplayMode | undefined, bars: DisplayMode | undefined): T {
  const { displayName: _name, displayBars: _bars, ...rest } = doc;
  return { ...rest, ...(name && { displayName: name }), ...(bars && { displayBars: bars }) } as T;
}
