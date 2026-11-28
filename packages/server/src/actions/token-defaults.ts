import type { Op } from '@vtt/core';
import type { Player } from '@vtt/shared';
import { type DefaultedLook, gameSettingsOf, toTokenDefaults, withTokenDefaults } from '@vtt/system-dnd5e';
import type { GameStore } from '../store/game-store.ts';
import { SCENES } from '../store/store-colls.ts';
import { requireGm } from '../play/table.ts';

// The GM's new token defaults (game settings, token-defaults.ts in the
// system) at work: new actors and tokens get them as they are made, and the
// GM can set them on everything already in the game.

const defaultsOf = (store: GameStore) => gameSettingsOf(store.world.settings);

/** A new actor or token with the game's defaults where it says nothing. */
export function newWithDefaults<T extends DefaultedLook>(store: GameStore, doc: T): T {
  return withTokenDefaults(doc, defaultsOf(store));
}

/** A transaction whose new actors, and new tokens of no actor, get the defaults. */
export function opsWithDefaults(store: GameStore, ops: readonly Op[]): Op[] {
  return ops.map((op) => {
    if (op.op !== 'create' || !madeWithLook(op.coll, op.doc)) return op;
    return { ...op, doc: newWithDefaults(store, op.doc as DefaultedLook & typeof op.doc) };
  });
}

function madeWithLook(coll: string, doc: Readonly<Record<string, unknown>>): boolean {
  return coll === 'actors' || (coll.endsWith('/tokens') && !doc.actor);
}

/** GM: every actor, and every token of every scene, set to the defaults; each seat keeps its own level. */
export function applyTokenDefaults(store: GameStore, player: Player): void {
  requireGm(player);
  const d = defaultsOf(store);
  for (const actor of [...store.actors.values()]) store.setActor(toTokenDefaults(actor, d));
  for (const scene of store.docs.all(SCENES)) {
    store.inScene(scene.id, () => {
      for (const token of [...store.tokens.values()]) store.setToken(toTokenDefaults(token, d));
    });
  }
}
