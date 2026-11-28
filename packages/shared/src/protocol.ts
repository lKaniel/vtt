import type {
  ArtIndex,
  AssetQuery,
  Doc,
  MediaEntry,
  Op,
  PackAsset,
  PackCompendium,
  PackInfo,
  PluginInfo,
} from '@vtt/core';
import type { Roll } from './dice.ts';
import type { ClockAction } from './clock.ts';
import type { Weather } from './weather.ts';
import type { Chunk, DoorState, Player, Point, Role, World } from './schema.ts';
import type { FogEdit } from './fog-edit.ts';
import type { MapEdit } from './map-edit.ts';
import type { RollMode } from './roll-modes.ts';
import type { ErrorEntry } from './error-log.ts';
import type { PartFloors } from './part-floors.ts';

// The engine's half of the wire protocol: scenes, maps, fog, documents and
// undo. A game system adds its own messages (attacks, spells, sheets) on top;
// D&D's full ClientMessage and ServerMessage are in system-dnd5e/protocol.ts.

/**
 * World settings a client needs; the player list is replaced by `you`. On a
 * combined scene, `partBakes` is the last bake of each part that has one
 * (scene-parts.ts): the map draws their pictures too; `partFloors`, how the
 * floors of each part that names them otherwise map onto the scene's
 * (part-floors.ts).
 */
export type WorldInfo = Omit<World, 'players'> & {
  partBakes?: Record<string, string>;
  partFloors?: Record<string, PartFloors>;
};

/** A chat line: text or a dice roll. Systems add their own cards (an attack, a spell). */
export interface ChatEntry {
  id: string;
  time: number;
  from: string;
  color: string;
  /** The writer's picture (Player.avatar). */
  avatar?: string;
  text?: string;
  roll?: Roll;
  /** What a roll is for, written after its formula ("/r 8d6 fire"); a system may read it (a damage type). */
  label?: string;
  /** The player who made it; none for the game's own cards. */
  by?: string;
  /** Who may read it (see roll-modes.ts); none: everyone. */
  mode?: Exclude<RollMode, 'public'>;
  /** A blind roll as its roller sees it: only that it was made. */
  hidden?: boolean;
  /** The GM undid the action this card reports. */
  undone?: boolean;
}

/** A document as it is now after a change; `doc` is missing when it was deleted. */
export interface DocChange {
  coll: string;
  id: string;
  doc?: Doc;
}

/** What Ctrl+Z and Ctrl+Shift+Z would do for you now, by name ("token edit", "move"). */
export interface HistoryState {
  undo?: string;
  redo?: string;
  /** GM only: the chat card of the latest game action, which can be undone from it. */
  card?: string;
}

/** What any client may send, whatever system its game plays. */
/** What the GM can do to a token's tie to its actor (see relinkToken). */
export type Relink = 'link' | 'unlink' | 'save' | 'reset' | 'keep' | 'new';

export type EngineClientMessage =
  /** The chunks this client's camera can see; the server streams them. */
  | { t: 'view'; chunks: string[] }
  /**
   * throughWalls: the GM's "ignore walls" mode, straight there (players walk
   * round them all the same). elevation: in a 3D scene, the height (feet) of
   * what the walk ends on, a bridge or a tower's top, as the 3D view finds it.
   */
  | { t: 'move'; token: string; to: Point; throughWalls?: boolean; elevation?: number }
  /** Lay your ruler through these waypoints, shown live to everyone on your scene; none puts it away (see ruler.ts). */
  | { t: 'ruler'; points: Point[] }
  /** Where your pointer is on the map, shown live to everyone on your scene; null: it left the map. */
  | { t: 'cursor'; at: Point | null }
  /** Point out a spot to everyone on your scene; the GM may `pull` everyone's view there. */
  | { t: 'ping'; at: Point; pull?: boolean }
  /** GM: pause the game (players can't act) or go on. */
  | { t: 'pause'; on: boolean }
  /** Mark these tokens as your targets, shown to everyone on your scene who can see them; none clears them. */
  | { t: 'target'; tokens: string[] }
  /** Who sees your rolls and the cards of your actions from now on (see roll-modes.ts). */
  | { t: 'rollMode'; mode: RollMode }
  /** GM: the soundboard plays a sound once for everyone at the table (each is sent `sound`). */
  | { t: 'playSound'; src: string; volume?: number }
  /** Something went wrong in this browser: it joins the GM's error log (error-log.ts). */
  | { t: 'reportError'; message: string; stack?: string; where?: string; browser?: string }
  /** GM: empties the error log. */
  | { t: 'clearErrors' }
  | { t: 'door'; chunk: string; wall: string; state: DoorState }
  /** Click a tile that has a trigger, with one of your creatures for the actions that move one (see triggers.ts). */
  | { t: 'trigger'; tile: string; token?: string }
  /** Answers a tile's question (`triggerChoice` from the server) with the option at `option`. */
  | { t: 'triggerChoice'; id: string; option: number }
  /** Take a token to another level of its scene: one an elevator it stands in serves (the GM: any). */
  | { t: 'changeLevel'; token: string; level: string }
  | { t: 'chat'; text: string }
  /** Change token fields; `null` removes one (e.g. `hp: null` heals fully). The GM may edit any token, a trusted player the ones they own. */
  | { t: 'editToken'; token: string; patch: Record<string, unknown> }
  | { t: 'deleteToken'; token: string }
  /**
   * GM: link a token to its actor (`keep`: its state becoming the actor's),
   * unlink it, save or reset an unlinked copy's changes, or make a token
   * without an actor into one it is linked to (`new`).
   */
  | { t: 'relinkToken'; token: string; how: Relink }
  /** GM: change what a seat may do at the table. */
  | { t: 'setRole'; player: string; role: Role }
  | { t: 'applyTokenDefaults' }
  | { t: 'chatOlder'; before: string }
  | { t: 'setPlays'; player: string; actor: string; plays: boolean }
  /** GM: draw or erase walls, doors, windows and lights. */
  | { t: 'mapEdit'; edit: MapEdit }
  /** GM: the time of day, 0 daylight to 1 pitch black. */
  | { t: 'darkness'; darkness: number }
  /** GM: start, stop or skip the game clock, set the date or change the calendar (see clock.ts). */
  | { t: 'clock'; action: ClockAction }
  /**
   * GM: one edit as a transaction of document ops, all or nothing (paste,
   * cut, delete). `txn` comes back on the resulting `docs` or a `reject`.
   */
  | { t: 'ops'; txn: string; label?: string; ops: Op[] }
  /** GM: look at (and edit) another scene; the players stay where they are. */
  | { t: 'viewScene'; scene: string }
  /** GM: the game moves to this scene, and everyone with it. */
  | { t: 'activateScene'; scene: string }
  /** GM: put one seat on a scene of its own; no scene sends it back to the game's. */
  | { t: 'sendPlayer'; player: string; scene?: string }
  /** GM: reveal, hide or reset explored fog on the scene you are on (see fog-edit.ts). */
  | { t: 'fog'; edit: FogEdit }
  /** Undo your latest edit (the GM: or the latest game action); `card` undoes the action that chat card reports. */
  | { t: 'undo'; card?: string }
  | { t: 'redo' }
  /** GM: the packs this game may use (answered with `packs`). */
  | { t: 'packs' }
  /** GM: the plugins this game may use (answered with `plugins`). */
  | { t: 'plugins' }
  /** GM: the pictures, sounds and videos of the game's assets and its packs (answered with `media`). */
  | { t: 'media' }
  /** GM: one compendium's documents, to copy into the game (answered with `compendium`). */
  | { t: 'compendium'; pack: string; compendium: string }
  /** GM: one whole document of a compendium (a split one lists only stubs), answered with `compendiumDoc`. */
  | { t: 'compendiumDoc'; pack: string; compendium: string; id: string }
  /** GM: map pieces from the asset catalogs of the game's packs, best first, `limit` per query (answered with `assets`). */
  | { t: 'findAssets'; queries: AssetQuery[]; limit?: number }
  /** GM: a file for the game's assets/uploads/, base64 (answered with `media`). */
  /** `ref` comes back with the answer, so the asker learns where the file went. */
  | { t: 'upload'; name: string; data: string; ref?: string }
  /** GM: the server downloads a picture from the web into the game's uploads. */
  | { t: 'uploadUrl'; url: string; ref?: string }
  /** GM: one file of a scene's bake (scene-bake.ts): a block of its picture pyramid, or the manifest last. */
  | { t: 'bakeBlock'; scene: string; bake: string; path: string; data: string; ref: string }
  /** Roll on a roll table into chat (players: tables shared with them); `gmOnly` whispers the result to the GM. */
  | { t: 'rollTable'; table: string; gmOnly?: boolean }
  /** Run a macro you may see: its chat lines are posted as if you typed them, said by `token` when you control it. */
  | { t: 'runMacro'; macro: string; token?: string }
  /** Draw `n` (default 1) cards from the top of a deck into a hand you own. */
  | { t: 'drawCards'; from: string; to: string; n?: number }
  /** Move cards (by cardKey) from a stack you own onto another: onto a pile plays them. */
  | { t: 'passCards'; from: string; to: string; cards: string[] }
  /** Shuffle a stack you own. */
  | { t: 'shuffleCards'; stack: string }
  /** GM: deal `n` (default 1) cards from a deck to each stack named. */
  | { t: 'dealCards'; from: string; to: string[]; n?: number }
  /** GM: gather every card of a deck back into it and shuffle it. */
  | { t: 'resetCards'; deck: string }
  /** GM: share a journal entry with every player and open it (at `page`) on their screens. */
  | { t: 'showJournal'; entry: string; page?: string }
  /** GM: open a picture on every player's screen. */
  | { t: 'showImage'; src: string; title?: string }
  /** Your seat's colour and picture; a null avatar takes it away. */
  | { t: 'profile'; color?: string; avatar?: string | null }
  /** Your own options for this game (see Player.settings), checked by the game's system; they replace the old ones. */
  | { t: 'seatSettings'; settings: Record<string, string> }
  /** GM: the game's rules edition and its options (see Game.settings), checked by its system; they replace the old ones. */
  | { t: 'gameSettings'; rules?: string; settings: Record<string, string> };

/** What the engine tells clients, whatever system the game plays. */
export type EngineServerMessage =
  | { t: 'chunk'; key: string; chunk: Chunk }
  /**
   * Explored fog of war on your scene: a player gets their own, the GM every
   * player's. `blocks` maps a block key to its bits (base64, "" for an empty
   * block, see fog.ts); `full` means forget the blocks not listed.
   */
  /** Explored fog of `player`, on the scene's floor `level` (none: the street, or a scene without floors). */
  | { t: 'fog'; player: string; level?: string; cell: number; blocks: Record<string, string>; full?: boolean }
  | { t: 'tokenGone'; id: string }
  /** A creature walked `path`, ending `elevation` feet up (none: on the ground). */
  | { t: 'moved'; id: string; path: Point[]; elevation?: number }
  /** Someone else on your scene laid their ruler through these waypoints; none: they put it away. */
  | { t: 'ruler'; player: string; name: string; color: string; points: Point[] }
  /** Someone else on your scene is pointing here; null: their pointer left the map. */
  | { t: 'cursor'; player: string; name: string; color: string; at: Point | null }
  /** Someone else on your scene pinged a spot; `pull`: the GM brings your view there. */
  | { t: 'ping'; player: string; name: string; color: string; at: Point; pull?: boolean }
  /** Someone else on your scene marked these tokens (those you can see) as their targets. */
  | { t: 'targets'; player: string; name: string; color: string; tokens: string[] }
  /** The GM paused the game, or let it go on. */
  | { t: 'paused'; on: boolean }
  /** GM only: the game's error log (error-log.ts), whole: on joining and when it is cleared. */
  | { t: 'errors'; entries: ErrorEntry[] }
  /** GM only: an error was logged, or one already there happened again (same id). */
  | { t: 'errorLogged'; entry: ErrorEntry }
  /** The time of day changed. */
  | { t: 'lighting'; darkness: number }
  /** The scene's weather changed (by hand, or with the time): no need to start over. */
  | { t: 'weather'; weather: Weather[] }
  /** A sound to play once: a trigger's, for everyone on the scene, or the GM's soundboard, for the whole table. */
  | { t: 'sound'; src: string; volume?: number }
  /** Your creature stepped into an elevator: pick one of these levels (answer with `changeLevel`). */
  | { t: 'levelChoice'; token: string; levels: string[] }
  /** A tile asks you to pick (Monk's dialog): answer with `triggerChoice` and the option's index. */
  | { t: 'triggerChoice'; id: string; title?: string; text: string; options: string[] }
  /** `ref` names the request that failed, when it named itself (an upload). */
  | { t: 'error'; message: string; ref?: string }
  /** GM only: documents changed, by `by` (a player id; none for a hand edit of the files). */
  | { t: 'docs'; changes: DocChange[]; by?: string; txn?: string }
  /** Your `ops` transaction was refused; nothing in it was applied. */
  | { t: 'reject'; txn: string; reason: string }
  | ({ t: 'history' } & HistoryState)
  /** Your undo (or redo) went through. */
  | { t: 'undone'; label: string; redo: boolean }
  /** The GM undid (or redid) the game action these chat cards report. */
  | { t: 'chatUndone'; ids: string[]; undone: boolean }
  /**
   * The rules content of the game's packs (monsters, items, spells for D&D)
   * and the pictures and animations they offer it: sent on joining and when it changes.
   */
  | { t: 'packContent'; compendia: PackCompendium[]; art: ArtIndex }
  /** GM: the packs the game may use; `problems` are packs the server couldn't read. */
  | { t: 'packs'; packs: PackInfo[]; problems: string[] }
  /** GM: the plugins the game may use; `problems` are plugins the server couldn't read or this game can't load. */
  | { t: 'plugins'; plugins: PluginInfo[]; problems: string[] }
  /** The media list; after an upload, where the file was saved (`ref` from the upload). */
  | { t: 'media'; entries: MediaEntry[]; uploaded?: { ref?: string; src: string } }
  /** GM: a file of a scene's bake was saved (`ref` from the `bakeBlock`). */
  | { t: 'bakeSaved'; ref: string }
  | { t: 'compendium'; pack: string; compendium: string; docs: unknown[] }
  | { t: 'compendiumDoc'; pack: string; compendium: string; id: string; doc: unknown }
  /** What `findAssets` found: per query, how many matched and the first of them. */
  | { t: 'assets'; results: { total: number; assets: PackAsset[] }[] }
  /** The GM shows you a journal entry: open it (at `page`). */
  | { t: 'showJournal'; entry: string; page?: string }
  /** The GM shows you a picture. */
  | { t: 'showImage'; src: string; title?: string }
  /** Your seat changed without the table starting over (your settings). */
  | { t: 'you'; you: Player };
