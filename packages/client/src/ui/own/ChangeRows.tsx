import { PlusIcon } from 'lucide-react';
import {
  CHANGE_KEYS,
  CHANGE_MODES,
  type ChangeKey,
  type ChangeMode,
  DamageTypeSchema,
  type EffectChange,
  gameSkills,
  keyName,
  LIST_KEYS,
} from '@vtt/system-dnd5e';
import { blankChange } from '../../content/effect-edit.ts';
import { gameContent } from '../../content/content.ts';
import { Button } from '../kit/button.tsx';
import { NumberField } from '../kit/number-field.tsx';
import { SelectField } from '../kit/select.tsx';
import { RemoveButton } from '../RemoveButton.tsx';
import { choices } from './fields.tsx';
import { type MessageKey, t } from '../../i18n/index.ts';

/** Every key, each skill (the 18 and the game's own) right after "All skills". */
function keyOptions(current: readonly EffectChange[]) {
  const skills = gameSkills(gameContent('2014')).map((s) => ({ value: `skills.${s.id}`, label: s.name }));
  const known = new Set<string>([...CHANGE_KEYS, ...skills.map((o) => o.value)]);
  const unknown = current.filter((c) => !known.has(c.key)).map((c) => ({ value: c.key, label: keyName(c.key) }));
  return CHANGE_KEYS.flatMap((k) => {
    const option = { value: k, label: keyName(k) };
    return k === 'skills.all' ? [option, ...skills, ...unknown] : [option];
  });
}
const MODE_LABELS: Record<ChangeMode, MessageKey> = {
  add: 'change.add',
  multiply: 'change.multiply',
  downgrade: 'change.downgrade',
  upgrade: 'change.upgrade',
  override: 'change.override',
};
const modeOptions = () => CHANGE_MODES.map((m) => ({ value: m, label: t(MODE_LABELS[m]) }));
const TYPE_OPTIONS = choices(DamageTypeSchema.options);
const isList = (key: ChangeKey) => (LIST_KEYS as readonly string[]).includes(key);

/** A new key keeps the value when it still fits (a number for a number), else starts afresh. */
function rekeyed(c: EffectChange, key: ChangeKey): EffectChange {
  if (isList(key)) return { key, mode: 'add', value: isList(c.key) ? c.value : 'fire' };
  return { key, mode: c.mode, value: isList(c.key) ? 1 : c.value };
}

function ChangeRow({
  change,
  keys,
  onChange,
}: Readonly<{ change: EffectChange; keys: { value: string; label: string }[]; onChange: (c: EffectChange) => void }>) {
  const list = isList(change.key);
  return (
    <>
      <SelectField
        aria-label={t('change.key')}
        value={change.key}
        onValueChange={(k) => onChange(rekeyed(change, k as ChangeKey))}
        options={keys}
      />
      {list ? (
        <SelectField
          aria-label={t('change.type')}
          className="col-span-2"
          value={String(change.value)}
          onValueChange={(value) => onChange({ ...change, value })}
          options={TYPE_OPTIONS}
        />
      ) : (
        <>
          <SelectField
            aria-label={t('change.how')}
            value={change.mode}
            onValueChange={(m) => onChange({ ...change, mode: m as ChangeMode })}
            options={modeOptions()}
          />
          <NumberField
            aria-label={t('change.by')}
            value={Number(change.value)}
            min={-99}
            max={99}
            step={change.mode === 'multiply' ? 0.5 : 1}
            onValueChange={(value) => onChange({ ...change, value })}
          />
        </>
      )}
    </>
  );
}

/** Foundry-style changes by key: each row names a statistic, how it changes, and by what. */
export function ChangeRows({
  changes,
  onChange,
}: Readonly<{ changes: readonly EffectChange[]; onChange: (changes: EffectChange[]) => void }>) {
  const set = (i: number, c: EffectChange) => onChange(changes.map((x, j) => (j === i ? c : x)));
  const keys = keyOptions(changes);
  return (
    <div className="flex flex-col gap-2" data-slot="change-rows">
      {changes.length > 0 && (
        <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2">
          {changes.map((c, i) => (
            <div key={i} className="contents">
              <ChangeRow change={c} keys={keys} onChange={(next) => set(i, next)} />
              <RemoveButton onClick={() => onChange(changes.filter((_, j) => j !== i))} />
            </div>
          ))}
        </div>
      )}
      <div>
        <Button variant="outline" size="sm" onClick={() => onChange([...changes, blankChange()])}>
          <PlusIcon /> {t('change.new')}
        </Button>
      </div>
    </div>
  );
}
