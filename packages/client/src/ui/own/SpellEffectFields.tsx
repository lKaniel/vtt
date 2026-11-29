import { ConditionSchema, DamageTypeSchema, type EffectTemplate, type Spell } from '@vtt/system-dnd5e';
import { setEffect } from '../../content/spell-edit.ts';
import { NumberField } from '../kit/number-field.tsx';
import { SelectField } from '../kit/select.tsx';
import { ToggleGroup, ToggleGroupItem } from '../kit/toggle-group.tsx';
import { ChangeRows } from './ChangeRows.tsx';
import { choices, Field, type SpellReplace, Tick } from './fields.tsx';
import { Input } from '../kit/input.tsx';
import { FormulaField } from './FormulaInput.tsx';
import { type MessageKey, t } from '../../i18n/index.ts';

// The homemade spell editor's Effect tab: what the spell leaves on each
// creature it lands on (failing its save, or hit): conditions, how long,
// a save again each turn, damage each turn, and changes to any statistic.

type Fx = EffectTemplate;
type Flag =
  | 'repeatSave'
  | 'endsOnDamage'
  | 'advantageAgainst'
  | 'disadvantageAgainst'
  | 'advantage'
  | 'disadvantage'
  | 'grounded';

const FLAGS: [Flag, MessageKey][] = [
  ['repeatSave', 'spellForm.fx.repeatSave'],
  ['endsOnDamage', 'spellForm.fx.endsOnDamage'],
  ['advantageAgainst', 'spellForm.fx.advantageAgainst'],
  ['disadvantageAgainst', 'spellForm.fx.disadvantageAgainst'],
  ['advantage', 'spellForm.fx.advantage'],
  ['disadvantage', 'spellForm.fx.disadvantage'],
  ['grounded', 'spellForm.fx.grounded'],
];
const TYPES = choices(DamageTypeSchema.options);

export function SpellEffectFields({ spell, replace }: Readonly<{ spell: Spell; replace: SpellReplace }>) {
  const fx: Fx = spell.effect ?? {};
  const set = (patch: Partial<Fx>) => replace(setEffect(spell, patch));
  return (
    <>
      <Field label={t('spellForm.fx.name')}>
        <Input value={fx.name ?? ''} placeholder={spell.name} onChange={(e) => set({ name: e.target.value })} />
      </Field>
      <Field label={t('own.effect.rounds')}>
        <NumberField
          aria-label={t('own.effect.rounds')}
          value={fx.rounds ?? 0}
          min={0}
          max={100000}
          onValueChange={(rounds) => set({ rounds })}
        />
      </Field>
      <Field label={t('own.effect.conditions')} wide group>
        <ToggleGroup
          type="multiple"
          className="grid w-full grid-cols-3 phone:grid-cols-2"
          value={fx.conditions ?? []}
          onValueChange={(v) => set({ conditions: v as Fx['conditions'] })}
        >
          {ConditionSchema.options.map((c) => (
            <ToggleGroupItem key={c} value={c} className="border-b border-l-0 border-gold-dim/40 py-1.5 capitalize">
              {c}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Field>
      {FLAGS.map(([flag, label]) => (
        <Tick key={flag} label={t(label)} on={!!fx[flag]} onChange={(on) => set({ [flag]: on })} />
      ))}
      <Bonuses fx={fx} set={set} />
      <TurnDamage fx={fx} set={set} />
      <Field label={t('own.effect.changes')} wide group>
        <ChangeRows changes={fx.changes ?? []} onChange={(changes) => set({ changes })} />
      </Field>
      <p className="col-span-2 text-xs text-muted-foreground">{t('spellForm.fx.hint')}</p>
    </>
  );
}

/** Dice added to (or, with a minus, taken from) its attacks and saves (bless, bane), or attacks against it (blade ward). */
function Bonuses({ fx, set }: Readonly<{ fx: Fx; set: (p: Partial<Fx>) => void }>) {
  return (
    <>
      <FormulaField
        label={t('spellForm.fx.attackBonus')}
        kind="dice"
        value={fx.attackBonus ?? ''}
        placeholder="1d4"
        onValueChange={(attackBonus) => set({ attackBonus })}
      />
      <FormulaField
        label={t('spellForm.fx.saveBonus')}
        kind="dice"
        value={fx.saveBonus ?? ''}
        placeholder="-1d4"
        onValueChange={(saveBonus) => set({ saveBonus })}
      />
      <FormulaField
        label={t('spellForm.fx.attackedBonus')}
        kind="dice"
        value={fx.attackedBonus ?? ''}
        placeholder="-1d4"
        onValueChange={(attackedBonus) => set({ attackedBonus })}
      />
    </>
  );
}

/** Damage at the start of each of its turns (searing smite): one row of dice and type. */
function TurnDamage({ fx, set }: Readonly<{ fx: Fx; set: (p: Partial<Fx>) => void }>) {
  const row = fx.turnDamage?.[0];
  const put = (dice: string, type = row?.type ?? 'fire') => set({ turnDamage: dice ? [{ dice, type }] : [] });
  return (
    <>
      <FormulaField
        label={t('spellForm.fx.turnDamage')}
        kind="dice"
        value={row?.dice ?? ''}
        placeholder="1d6"
        onValueChange={(dice) => put(dice)}
      />
      <Field label={t('spellForm.damageType')}>
        <SelectField
          value={row?.type ?? 'fire'}
          disabled={!row}
          onValueChange={(v) => row && put(row.dice, v as typeof row.type)}
          options={TYPES}
        />
      </Field>
    </>
  );
}
