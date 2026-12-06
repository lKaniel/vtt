import { type ReactNode, useState } from 'react';
import { LibraryIcon, PencilIcon, PlusIcon } from 'lucide-react';
import { changeOwn, type Feature, type Item, makeOwn, type OwnKind, type Spell } from '@vtt/system-dnd5e';
import { Button } from '../kit/button.tsx';
import type { Update } from '../sheet-model.ts';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../kit/dialog.tsx';
import { FeatureForm } from './FeatureForm.tsx';
import { ItemForm } from './ItemForm.tsx';
import { SpellForm } from './SpellForm.tsx';
import type { Draft } from '../sheet-model.ts';
import { t } from '../../i18n/index.ts';
import type { Session } from '../../session/session.ts';
import { homebrewFrom } from '../../content/homebrew-edit.ts';
import { homebrewIdTaken } from '../../content/homebrew-ids.ts';

/** Which own entry is open in the editor. */
interface Editing {
  kind: OwnKind;
  id: string;
}

const TITLES = { item: 'own.item', spell: 'own.spell', feature: 'own.feature' } as const;

/** The window that edits something made on this sheet; every change saves itself. */
/** What a page can add to the editor: for a spell, the sheet's "cast with" pick and the way back to the book one. */
export interface OwnExtras {
  spell?: (spell: Spell) => ReactNode;
}

function OwnEditor({
  value,
  update,
  editing,
  session,
  extras,
  onClose,
}: Readonly<{
  value: Draft;
  update: Update;
  editing: Editing | undefined;
  session?: Session;
  extras?: OwnExtras;
  onClose: () => void;
}>) {
  const entry = editing && value.own?.[`${editing.kind}s`]?.find((x) => x.id === editing.id);
  return (
    <Dialog open={!!entry} onOpenChange={(open) => !open && onClose()}>
      {editing && entry && (
        <DialogContent className="w-[min(620px,calc(100vw-32px))]">
          <DialogTitle>{t('own.editTitle', { kind: t(TITLES[editing.kind]), name: entry.name })}</DialogTitle>
          <DialogDescription>{t('own.editHint')}</DialogDescription>
          <OwnForm editing={editing} entry={entry} update={update} session={session} extras={extras} />
          {session?.isGm() && editing.kind !== 'feature' && (
            <ToCompendium key={entry.id} session={session} kind={editing.kind} entry={entry as Item | Spell} />
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}

function OwnForm({
  editing,
  entry,
  update,
  session,
  extras,
}: Readonly<{
  editing: Editing;
  entry: Item | Spell | Feature;
  update: Update;
  session?: Session;
  extras?: OwnExtras;
}>) {
  const save = (next: Item | Spell | Feature) => update((d) => changeOwn(d, editing.kind, next as never), false);
  if (editing.kind === 'item') return <ItemForm key={entry.id} item={entry as Item} onSave={save} session={session} />;
  if (editing.kind === 'spell')
    return <SpellForm key={entry.id} spell={entry as Spell} onSave={save} extra={extras?.spell?.(entry as Spell)} />;
  return <FeatureForm key={entry.id} feature={entry as Feature} onSave={save} />;
}

/**
 * The GM's "Save to compendium": a copy of this sheet's item or spell
 * becomes one of the game's own (Compendium > Homebrew), shared, to drag
 * onto any other creature instead of making it again.
 */
function ToCompendium({
  session,
  kind,
  entry,
}: Readonly<{ session: Session; kind: 'item' | 'spell'; entry: Item | Spell }>) {
  const [saved, setSaved] = useState<string>();
  const save = () => {
    const doc = homebrewFrom(kind, entry, homebrewIdTaken(session, kind));
    session.journal.createHomebrew({ ...doc, ownership: { default: 'observer' } });
    setSaved(doc.name);
  };
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {saved && (
        <span className="muted text-xs" role="status">
          {t('own.savedToCompendium', { name: saved })}
        </span>
      )}
      <Button variant="outline" size="sm" title={t('own.toCompendiumHint')} onClick={save}>
        <LibraryIcon /> {t('own.toCompendium')}
      </Button>
    </div>
  );
}

/**
 * Making things on a sheet: `create` adds a blank one and opens it, `open`
 * opens one made earlier; render `dialog` once on the page.
 */
export function useOwnEditor(value: Draft, update: Update, session?: Session, extras?: OwnExtras) {
  const [editing, setEditing] = useState<Editing>();
  const create = (kind: OwnKind) => {
    const { id } = makeOwn(value, kind);
    update((d) => makeOwn(d, kind).sheet, true);
    setEditing({ kind, id });
  };
  const dialog = (
    <OwnEditor
      value={value}
      update={update}
      editing={editing}
      session={session}
      extras={extras}
      onClose={() => setEditing(undefined)}
    />
  );
  return { create, open: (kind: OwnKind, id: string) => setEditing({ kind, id }), dialog };
}

/** Whether `id` was made on this sheet (rather than taken from a compendium). */
export const isOwn = (value: Draft, kind: OwnKind, id: string) => !!value.own?.[`${kind}s`]?.some((x) => x.id === id);

/** The "New …" button at the foot of a page, with where existing things come from. */
export function NewButton({ label, onClick }: Readonly<{ label: string; onClick: () => void }>) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" onClick={onClick}>
        <PlusIcon /> {label}
      </Button>
      <span className="muted text-xs">{t('own.existing')}</span>
    </div>
  );
}

/** The pencil that opens something made on this sheet. */
export function EditButton({ name, onClick }: Readonly<{ name: string; onClick: () => void }>) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={t('own.editName', { name })}
      title={t('own.edit')}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <PencilIcon />
    </Button>
  );
}
