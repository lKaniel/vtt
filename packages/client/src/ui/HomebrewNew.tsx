import { slugify } from '@vtt/core';
import { type ReactNode, useState } from 'react';
import type { Session } from '../session/session.ts';
import { Button } from './kit/button.tsx';
import { Input } from './kit/input.tsx';

// The name box and button that start a homebrew document (a class, a spell,
// a skill): its id is the name made into a slug, and must be free.

export function NewHomebrew({
  session,
  label,
  button,
  onCreate,
  children,
}: Readonly<{
  session: Session;
  label: string;
  button: string;
  onCreate: (id: string, name: string) => void;
  /** More fields between the name and the button (a skill's ability). */
  children?: ReactNode;
}>) {
  const [name, setName] = useState('');
  const id = slugify(name);
  const free = !!id && !session.docs.get('homebrew', id);
  const create = () => {
    if (!free) return;
    onCreate(id, name.trim());
    setName('');
  };
  return (
    <div className="flex gap-1">
      <Input
        value={name}
        placeholder={label}
        aria-label={label}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && create()}
      />
      {children}
      <Button variant="outline" size="sm" disabled={!free} onClick={create}>
        {button}
      </Button>
    </div>
  );
}
