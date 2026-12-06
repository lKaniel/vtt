import { freeId, slugify, type Doc } from '@vtt/core';
import type { Item } from '@vtt/system-dnd5e';
import { PencilIcon, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { blankItem, itemOfDoc, itemPatch } from '../content/homebrew-edit.ts';
import { homebrewIdTaken } from '../content/homebrew-ids.ts';
import { t } from '../i18n/index.ts';
import type { Session } from '../session/session.ts';
import { Button } from './kit/button.tsx';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './kit/dialog.tsx';
import { NewHomebrew } from './HomebrewNew.tsx';
import { ItemForm } from './own/ItemForm.tsx';

// The game's own items, in the Compendium's Homebrew: each is a homebrew
// document of kind "item", shared so every sheet and the Compendium know
// it, and dragged onto any creature like a book item, so a campaign item is
// made once rather than on each sheet. Made in the sheet's item editor.

const nameOf = (doc: Doc) => (typeof doc.name === 'string' ? doc.name : doc.id);

export function HomebrewItems({ session }: Readonly<{ session: Session }>) {
  const [open, setOpen] = useState<string>();
  const docs = session.docs.all('homebrew').filter((d) => d.kind === 'item');
  const taken = homebrewIdTaken(session, 'item');
  const create = (id: string, name: string) => {
    session.journal.createHomebrew({ ...blankItem(id, name), ownership: { default: 'observer' } });
    setOpen(id);
  };
  const editing = open ? session.docs.get('homebrew', open) : undefined;
  return (
    <section className="flex flex-col gap-2" aria-label={t('compendium.items')} data-slot="homebrew-items">
      <h4 className="m-0 font-display text-sm tracking-wider text-gold">{t('compendium.items')}</h4>
      <NewHomebrew
        session={session}
        label={t('compendium.itemName')}
        button={t('compendium.newItem')}
        idFor={(name) => freeId(slugify(name) || 'item', taken, { bare: true })}
        onCreate={create}
      />
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {docs.map((doc) => (
          <ItemRow key={doc.id} session={session} doc={doc} onOpen={() => setOpen(doc.id)} />
        ))}
      </ul>
      {!docs.length && <p className="muted">{t('compendium.noItems')}</p>}
      {editing && <ItemEditor key={editing.id} session={session} doc={editing} onClose={() => setOpen(undefined)} />}
    </section>
  );
}

function ItemRow({ session, doc, onOpen }: Readonly<{ session: Session; doc: Doc; onOpen: () => void }>) {
  const name = nameOf(doc);
  return (
    <li className="flex items-center gap-2 text-sm">
      <span className="flex-1">{name}</span>
      <Button variant="ghost" size="icon-sm" aria-label={t('own.editName', { name })} onClick={onOpen}>
        <PencilIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t('compendium.deleteItem', { name })}
        onClick={() => session.journal.deleteEntry('homebrew', doc.id)}
      >
        <Trash2 />
      </Button>
    </li>
  );
}

/** The item's editor; the last version the schema took is saved on Save, as one edit. */
function ItemEditor({ session, doc, onClose }: Readonly<{ session: Session; doc: Doc; onClose: () => void }>) {
  const latest = useRef<Item | undefined>(undefined);
  const save = () => {
    if (latest.current) session.journal.patchEntry('homebrew', doc.id, itemPatch(latest.current), 'edit item');
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[min(640px,calc(100vw-32px))]" data-slot="homebrew-item-editor">
        <DialogTitle>{nameOf(doc)}</DialogTitle>
        <DialogDescription>{t('compendium.itemHint')}</DialogDescription>
        <ItemForm item={itemOfDoc(doc)} session={session} onSave={(i) => (latest.current = i)} />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('classEditor.cancel')}
          </Button>
          <Button onClick={save}>{t('compendium.saveItem')}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
