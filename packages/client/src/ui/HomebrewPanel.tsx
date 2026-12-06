import type { Doc } from '@vtt/core';
import { useState } from 'react';
import { blankClass } from '../content/homebrew-edit.ts';
import type { Session } from '../session/session.ts';
import { ClassEditor } from './ClassEditor.tsx';
import { NewHomebrew } from './HomebrewNew.tsx';
import { HomebrewItems } from './HomebrewItems.tsx';
import { HomebrewSkills } from './HomebrewSkills.tsx';
import { HomebrewSpells } from './HomebrewSpells.tsx';
import { Button } from './kit/button.tsx';
import { t } from '../i18n/index.ts';

// The GM's homebrew classes, in the Compendium tab: make one, open it in the
// editor, and share it so the players' sheets can read it; then the game's own skills.

const nameOf = (doc: Doc) => (typeof doc.name === 'string' ? doc.name : doc.id);
const shared = (doc: Doc) => (doc.ownership as { default?: string } | undefined)?.default === 'observer';

export function HomebrewPanel({ session }: Readonly<{ session: Session }>) {
  const [open, setOpen] = useState<string>();
  const docs = session.docs.all('homebrew').filter((d) => d.kind === 'class');
  const create = (id: string, name: string) => {
    session.journal.createHomebrew({ ...blankClass(id, name), ownership: { default: 'observer' } });
    setOpen(id);
  };
  const editing = open ? session.docs.get('homebrew', open) : undefined;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1" data-slot="homebrew">
      <NewHomebrew session={session} label={t('homebrew.newName')} button={t('homebrew.new')} onCreate={create} />
      <ul className="rows">
        {docs.map((doc) => (
          <li key={doc.id} className="scene-row">
            <Button variant="link" onClick={() => setOpen(doc.id)}>
              {nameOf(doc)}
            </Button>
            <span className="row-actions">
              <Button
                variant="outline"
                size="sm"
                title={shared(doc) ? t('homebrew.unshareTitle') : t('homebrew.shareTitle')}
                onClick={() =>
                  session.journal.patchEntry('homebrew', doc.id, {
                    ownership: shared(doc) ? null : { default: 'observer' },
                  })
                }
              >
                {shared(doc) ? t('homebrew.shared') : t('homebrew.share')}
              </Button>
            </span>
          </li>
        ))}
      </ul>
      {!docs.length && <p className="muted">{t('homebrew.none')}</p>}
      <p className="muted lib-hint">{t('homebrew.hint')}</p>
      <HomebrewItems session={session} />
      <HomebrewSpells session={session} />
      <HomebrewSkills session={session} />
      {editing && <ClassEditor key={editing.id} session={session} doc={editing} onClose={() => setOpen(undefined)} />}
    </div>
  );
}
