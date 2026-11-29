import { BookOpenIcon, BoxIcon, GhostIcon, LogOutIcon, MapIcon, Redo2Icon, Undo2Icon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SoundScape } from '../audio/audio.ts';
import { MapView } from '../canvas/MapView.ts';
import { t } from '../i18n/index.ts';
import { followView3d } from '../view3d/view3d-switch.ts';
import { Session } from '../session/session.ts';
import { ActionBar } from './ActionBar.tsx';
import { listenToClipboard, listenToKeys, listenToSpace, toggleSheet } from '../keys/game-keys.ts';
import { Sheets } from './sheet/PoppedSheets.tsx';
import { ClockBar } from './clock/ClockBar.tsx';
import { SidePanel } from './SidePanel.tsx';
import { TableReady } from './TableReady.tsx';
import { ContextMenu } from './ContextMenu.tsx';
import { blockNativeMenu } from '../keys/native-menu.ts';
import { ImageViewer } from './ImageViewer.tsx';
import { BuilderWindow } from './creator/BuilderWindow.tsx';
import { PileWindow } from './PileWindow.tsx';
import { InspectCard } from './InspectCard.tsx';
import { DiceOverlay } from './DiceOverlay.tsx';
import { Inspector } from './Inspector.tsx';
import { JournalViewer } from './JournalViewer.tsx';
import { AdventureBook } from './book/AdventureBook.tsx';
import { MapTools } from './MapTools.tsx';
import { PartyBar } from './PartyBar.tsx';
import { ObserveBanner } from './ObserveBanner.tsx';
import { PauseBanner, PauseButton } from './PauseBanner.tsx';
import { ReactionPrompt } from './ReactionPrompt.tsx';
import { RollDialog } from './RollDialog.tsx';
import { LevelPrompt } from './LevelPrompt.tsx';
import { TileQuestion } from './TileQuestion.tsx';
import { SceneNav } from './SceneNav.tsx';
import { useLeftColumn } from './useLeftColumn.ts';
import { TokenHud } from './TokenHud.tsx';
import { TurnOrder } from './TurnOrder.tsx';
import { useSession } from './useSession.ts';
import { SettingsMenu } from './SettingsMenu.tsx';
import { ClaudeKey } from './ClaudeKey.tsx';
import { Button } from './kit/button.tsx';
import { exposeApi } from '../scripting/script-api.ts';
import { OptimiseButton } from './OptimiseButton.tsx';
import { PhoneScreens } from './PhoneNav.tsx';
import { usePhoneRoot } from './usePhone.ts';

export function GameScreen({ gameId, onLeave }: Readonly<{ gameId?: string; onLeave: () => void }>) {
  const [session] = useState(() => new Session(gameId));
  const host = useRef<HTMLDivElement>(null);
  useSession(session);
  const phone = usePhoneRoot();

  useEffect(() => openMap(session, host.current!), [session]);

  useEffect(() => listenToKeys(session), [session]);
  useEffect(() => listenToSpace(session), [session]);
  useEffect(() => listenToClipboard(session), [session]);
  useEffect(() => exposeApi(session.scripts.vtt), [session]);
  useEffect(() => blockNativeMenu(document), []);
  useEffect(() => {
    const sound = new SoundScape(session);
    return () => sound.destroy();
  }, [session]);

  return (
    // The party portraits move down under the scene navigation bar while it shows.
    <div className="game has-[[data-slot=scene-nav]]:[&_.party]:top-[calc(var(--left-top,50px)+44px)]!">
      <div className="map" ref={host} />
      <TopStrip session={session} onLeave={onLeave} />
      <SceneNav session={session} />
      <PartyBar session={session} />
      <MapTools session={session} />
      <Inspector session={session} />
      <JournalViewer session={session} />
      <AdventureBook session={session} />
      <ImageViewer session={session} />
      <PileWindow session={session} />
      <BuilderWindow session={session} />
      <InspectCard session={session} />
      <DiceOverlay session={session} />
      <ReactionPrompt session={session} />
      <RollDialog session={session} />
      <LevelPrompt session={session} />
      <TileQuestion session={session} />
      <ActionBar session={session} onSheet={() => toggleSheet(session)} />
      <Sheets session={session} />
      {phone ? <PhoneScreens session={session} /> : <SidePanel session={session} />}
      <Toast session={session} />
      <ContextMenu session={session} />
      <TokenHud session={session} />
      <PauseBanner session={session} />
      <ObserveBanner session={session} />
      <TableReady key={session.scene} session={session} />
    </div>
  );
}

/** The top bar and the fight controls share one row, so neither can lie over the other; the left column starts under it. */
function TopStrip({ session, onLeave }: Readonly<{ session: Session; onLeave: () => void }>) {
  const leftColumn = useLeftColumn();
  return (
    <div ref={leftColumn} className="top-strip phone:right-2 phone:left-2 phone:flex-wrap phone:gap-1.5">
      <TopBar session={session} onLeave={onLeave} />
      <TurnOrder session={session} />
    </div>
  );
}

/** The bar across the top: connection, game and scene, clock, you, pause, undo, Claude, settings, leave. */
function TopBar({ session, onLeave }: Readonly<{ session: Session; onLeave: () => void }>) {
  return (
    // Its icon buttons keep their size on a touch screen (with a 24 px hit area), so the bar stays one line.
    <header className="topbar frame phone:w-full phone:gap-1 phone:px-2 pointer-coarse:[&_[data-slot=button]]:size-6">
      <span
        className={`status status-${session.status}`}
        title={session.status === 'open' ? 'Connected' : session.status}
      />
      <strong className="world-name phone:hidden" title={session.world?.name}>
        {session.world?.name ?? 'Connecting…'}
      </strong>
      {session.scenes.name && <span className="scene-name phone:hidden">{session.scenes.name}</span>}
      <ClockBar session={session} />
      <span className="you phone:mr-auto phone:truncate" style={{ color: session.you?.color }}>
        {session.you?.name}
      </span>
      <PauseButton session={session} />
      <BookButton session={session} />
      <UndoButtons session={session} />
      <ThroughWallsButton session={session} />
      <View3DButton session={session} />
      <OptimiseButton session={session} />
      {session.gameId && (
        <span className="contents phone:hidden">
          <ClaudeKey game={session.gameId} />
        </span>
      )}
      <SettingsMenu session={session} />
      <Button variant="ghost" size="icon-sm" onClick={onLeave} title={t('table.leave')} aria-label={t('table.leave')}>
        <LogOutIcon />
      </Button>
    </header>
  );
}

/** Opens the adventure book (J): quests, maps, lore, the party log. */
function BookButton({ session }: Readonly<{ session: Session }>) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-pressed={!!session.book.tab}
      onClick={() => session.book.toggle()}
      title={t('book.open')}
      aria-label={t('book.open')}
    >
      <BookOpenIcon />
    </Button>
  );
}

/** On a 3D scene, the GM lays the map flat to edit it and stands it up again (key V); nobody else has the button. */
function View3DButton({ session }: Readonly<{ session: Session }>) {
  if (!session.view3d.canFlip) return null;
  const on = session.view3d.on;
  const label = on ? t('view3d.flat') : t('view3d.stand');
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-pressed={!on}
      onClick={() => session.view3d.toggle()}
      title={label}
      aria-label={label}
    >
      {on ? <MapIcon /> : <BoxIcon />}
    </Button>
  );
}

/** The GM's "ignore walls" switch (Shift+W): creatures they move go straight through walls. */
function ThroughWallsButton({ session }: Readonly<{ session: Session }>) {
  if (!session.isGm()) return null;
  const on = session.throughWalls.on;
  const label = on ? t('walls.heed') : t('walls.ignore');
  return (
    <Button
      variant={on ? 'default' : 'ghost'}
      size="icon-sm"
      aria-pressed={on}
      onClick={() => session.throughWalls.toggle()}
      title={label}
      aria-label={t('walls.ghost')}
    >
      <GhostIcon />
    </Button>
  );
}

/** ↶ and ↷ in the top bar, named after what they would undo or redo. */
function UndoButtons({ session }: Readonly<{ session: Session }>) {
  const { undo, redo } = session.edits.history;
  return (
    <span className="undo-buttons phone:hidden">
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={!undo}
        onClick={() => session.edits.undo()}
        title={undo ? t('gameScreen.undoThe', { what: undo }) : t('gameScreen.nothingToUndo')}
        aria-label={t('gameScreen.undo')}
      >
        <Undo2Icon />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={!redo}
        onClick={() => session.edits.redo()}
        title={redo ? t('gameScreen.redoThe', { what: redo }) : t('gameScreen.nothingToRedo')}
        aria-label={t('gameScreen.redo')}
      >
        <Redo2Icon />
      </Button>
    </span>
  );
}

/** The map in `host`, and the connection once it listens (so it sees the first world snapshot); returns the cleanup. */
function openMap(session: Session, host: HTMLDivElement): () => void {
  const map = new MapView(session);
  let live = true;
  let off3d: (() => void) | undefined;
  void map.init(host).then(() => {
    if (!live) return;
    off3d = followView3d(session, map, host);
    session.connect();
  });
  return () => {
    live = false;
    off3d?.();
    session.close();
    map.destroy();
  };
}

const TOAST_MS = 3000;

function Toast({ session }: Readonly<{ session: Session }>) {
  const [dismissed, setDismissed] = useState<number>();
  const error = session.error;
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => {
      setDismissed(error.at);
    }, TOAST_MS);
    return () => {
      clearTimeout(t);
    };
  }, [error]);
  if (!error || dismissed === error.at) return null;
  return <div className={error.info ? 'toast toast-info' : 'toast'}>{error.message}</div>;
}
