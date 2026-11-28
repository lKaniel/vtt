import type { Doc } from '@vtt/core';
import type { Spell } from '@vtt/system-dnd5e';
import { PencilIcon, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { blankSpell, spellOfDoc, spellPatch } from '../content/homebrew-edit.ts';
import { t } from '../i18n/index.ts';
import type { Session } from '../session/session.ts';
import { Button } from './kit/button.tsx';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './kit/dialog.tsx';
import { NewHomebrew } from './HomebrewNew.tsx';
import { SpellForm } from './own/SpellForm.tsx';

// The game's own spells, in the Compendium's Homebrew: each is a homebrew
// document of kind "spell", shared so every sheet and the Compendium know
// it, and dragged onto a sheet like a book spell. Made in the same editor
// as a sheet's homemade spells, saved as one edit.

const nameOf = (doc: Doc) => (typeof doc.name === 'string' ? doc.name : doc.id);

export function HomebrewSpells({ session }: Readonly<{ session: Session }>) {
  const [open, setOpen] = useState<string>();
  const docs = session.docs.all('homebrew').filter((d) => d.kind === 'spell');
  const create = (id: string, name: string) => {
    session.journal.createHomebrew({ ...blankSpell(id, name), ownership: { default: 'observer' } });
    setOpen(id);
  };
  const editing = open ? session.docs.get('homebrew', open) : undefined;
  return (
    <section className="flex flex-col gap-2" aria-label={t('compendium.spells')} data-slot="homebrew-spells">
      <h4 className="m-0 font-display text-sm tracking-wider text-gold">{t('compendium.spells')}</h4>
      <NewHomebrew
        session={session}
        label={t('compendium.spellName')}
        button={t('compendium.newSpell')}
        onCreate={create}
      />
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {docs.map((doc) => (
          <SpellRow key={doc.id} session={session} doc={doc} onOpen={() => setOpen(doc.id)} />
        ))}
      </ul>
      {!docs.length && <p className="muted">{t('compendium.noSpells')}</p>}
      {editing && <SpellEditor key={editing.id} session={session} doc={editing} onClose={() => setOpen(undefined)} />}
    </section>
  );
}

function SpellRow({ session, doc, onOpen }: Readonly<{ session: Session; doc: Doc; onOpen: () => void }>) {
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
        aria-label={t('compendium.deleteSpell', { name })}
        onClick={() => session.journal.deleteEntry('homebrew', doc.id)}
      >
        <Trash2 />
      </Button>
    </li>
  );
}

/** The spell's editor; the last version the schema took is saved on Save, as one edit. */
function SpellEditor({ session, doc, onClose }: Readonly<{ session: Session; doc: Doc; onClose: () => void }>) {
  const latest = useRef<Spell | undefined>(undefined);
  const save = () => {
    if (latest.current) session.journal.patchEntry('homebrew', doc.id, spellPatch(doc, latest.current), 'edit spell');
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[min(640px,calc(100vw-32px))]" data-slot="homebrew-spell-editor">
        <DialogTitle>{nameOf(doc)}</DialogTitle>
        <DialogDescription>{t('compendium.spellHint')}</DialogDescription>
        <SpellForm spell={spellOfDoc(doc)} onSave={(s) => (latest.current = s)} />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('classEditor.cancel')}
          </Button>
          <Button onClick={save}>{t('compendium.saveSpell')}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
