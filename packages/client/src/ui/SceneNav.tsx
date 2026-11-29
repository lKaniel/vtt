import type { Doc } from '@vtt/core';
import { isGm, navLabel, navScenes, sceneThumb } from '@vtt/shared';
import { ChevronDownIcon, PlayIcon } from 'lucide-react';
import { useState } from 'react';
import { assetUrl } from '../assets.ts';
import type { Session } from '../session/session.ts';
import { Button } from './kit/button.tsx';
import { Popover, PopoverContent, PopoverTrigger } from './kit/popover.tsx';
import { t } from '../i18n/index.ts';

/**
 * GM: the scene navigation under the top bar, as narrow as the party below
 * it so it never covers the fight controls. It shows the scene you are on;
 * it opens to the scenes marked for it (Scenes tab: "In the navigation bar"),
 * the game's and yours. Click one to look at it; the play button moves the
 * game there.
 */
export function SceneNav({ session }: Readonly<{ session: Session }>) {
  const [open, setOpen] = useState(false);
  if (!session.you || !isGm(session.you)) return null;
  const scenes = navScenes(session.docs, { active: session.scenes.active, here: session.scene });
  if (scenes.length < 2) return null;
  const here = scenes.find((d) => d.id === session.scene) ?? scenes[0]!;
  return (
    <nav
      data-slot="scene-nav"
      aria-label={t('sceneNav.label')}
      className="absolute top-[calc(var(--left-top,50px)+8px)] left-2 z-20 w-[170px]"
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button size="sm" variant="outline" className="w-full justify-between" title={navLabel(here)}>
            <span className="min-w-0 truncate">{navLabel(here)}</span>
            <ChevronDownIcon />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="flex w-[min(320px,calc(100vw-32px))] flex-col gap-1 p-1.5">
          {scenes.map((doc) => (
            <SceneChip key={doc.id} session={session} doc={doc} onPick={() => setOpen(false)} />
          ))}
        </PopoverContent>
      </Popover>
    </nav>
  );
}

function SceneChip({ session, doc, onPick }: Readonly<{ session: Session; doc: Doc; onPick: () => void }>) {
  const here = session.scene === doc.id;
  const active = session.scenes.active === doc.id;
  const thumb = sceneThumb(session.docs, doc.id);
  const name = navLabel(doc);
  return (
    <div className="flex items-center gap-1">
      <Button
        size="sm"
        variant={here ? 'default' : 'ghost'}
        aria-pressed={here}
        className="min-w-0 flex-1 justify-start"
        title={`${name}\n${active ? t('sceneNav.here') : t('sceneNav.look')}`}
        onClick={() => {
          session.scenes.view(doc.id);
          onPick();
        }}
      >
        {thumb && <img src={assetUrl(thumb)} alt="" className="h-5 w-8 flex-none rounded-sm object-cover" />}
        {active && <PlayIcon className="flex-none text-gold-bright" />}
        <span className="min-w-0 truncate">{name}</span>
      </Button>
      {!active && (
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={t('sceneNav.play')}
          title={t('sceneNav.playTitle')}
          onClick={() => session.scenes.activate(doc.id)}
        >
          <PlayIcon />
        </Button>
      )}
    </div>
  );
}
