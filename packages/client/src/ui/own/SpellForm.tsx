import type { ReactNode } from 'react';
import { CastingTimeSchema, type Spell, SpellSchema } from '@vtt/system-dnd5e';
import { toggleIn } from '../../content/spell-edit.ts';
import { Checkbox } from '../kit/checkbox.tsx';
import { Input } from '../kit/input.tsx';
import { NumberField } from '../kit/number-field.tsx';
import { SelectField } from '../kit/select.tsx';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../kit/tabs.tsx';
import { Textarea } from '../kit/textarea.tsx';
import { choices, Field, NameField, Problem, type SpellChange, Tick, useChecked } from './fields.tsx';
import { SpellEffectFields } from './SpellEffectFields.tsx';
import { SpellReachFields, SpellRollFields } from './SpellRollFields.tsx';
import { t } from '../../i18n/index.ts';

// A spell made or changed by hand: its basics, whom it reaches (targets, an
// area, a lasting zone), how it lands (attack or save, damage, healing,
// upcasting) and what it leaves on those it lands on, in four tabs. Every
// field is one the engine runs, so a homemade spell plays like a book one.

const SCHOOLS = [
  'abjuration',
  'conjuration',
  'divination',
  'enchantment',
  'evocation',
  'illusion',
  'necromancy',
  'transmutation',
];
const CASTING = {
  action: 'spellForm.action',
  bonus: 'spellForm.bonus',
  reaction: 'spellForm.reaction',
  minute: 'spellForm.minute',
  hour: 'spellForm.hour',
} as const;
const COMPONENTS = ['v', 's', 'm'] as const;

/**
 * A homemade spell's editor. `extra` goes at the top of the first tab (the
 * sheet's "cast with" pick for a spell copied from the book).
 */
export function SpellForm({
  spell,
  onSave,
  extra,
}: Readonly<{ spell: Spell; onSave: (spell: Spell) => void; extra?: ReactNode }>) {
  const { draft, change, replace, problem } = useChecked<Spell>(spell, SpellSchema, onSave);
  return (
    <Tabs defaultValue="basics" data-slot="spell-form">
      <TabsList>
        <TabsTrigger value="basics">{t('spellForm.tabBasics')}</TabsTrigger>
        <TabsTrigger value="reach">{t('spellForm.tabReach')}</TabsTrigger>
        <TabsTrigger value="roll">{t('spellForm.tabRoll')}</TabsTrigger>
        <TabsTrigger value="effect">{t('spellForm.tabEffect')}</TabsTrigger>
      </TabsList>
      <TabsContent value="basics" className="grid grid-cols-2 gap-3">
        {extra}
        <SpellBasics spell={draft} change={change} />
      </TabsContent>
      <TabsContent value="reach" className="grid grid-cols-2 gap-3">
        <SpellReachFields spell={draft} replace={replace} change={change} />
      </TabsContent>
      <TabsContent value="roll" className="grid grid-cols-2 gap-3">
        <SpellRollFields spell={draft} replace={replace} change={change} />
      </TabsContent>
      <TabsContent value="effect" className="grid grid-cols-2 gap-3">
        <SpellEffectFields spell={draft} replace={replace} />
      </TabsContent>
      <Problem text={problem} />
    </Tabs>
  );
}

function SpellBasics({ spell, change }: Readonly<{ spell: Spell; change: SpellChange }>) {
  return (
    <>
      <NameField name={spell.name} onChange={(name) => change({ name })} />
      <Field label={t('spellForm.level')}>
        <NumberField
          aria-label={t('spellForm.level')}
          value={spell.level}
          min={0}
          max={9}
          onValueChange={(level) => change({ level })}
        />
      </Field>
      <Field label={t('spellForm.school')}>
        <SelectField value={spell.school} onValueChange={(school) => change({ school })} options={choices(SCHOOLS)} />
      </Field>
      <Field label={t('spellForm.casting')}>
        <SelectField
          value={spell.castingTime}
          onValueChange={(v) => change({ castingTime: v as Spell['castingTime'] })}
          options={CastingTimeSchema.options.map((c) => ({ value: c, label: t(CASTING[c]) }))}
        />
      </Field>
      <Field label={t('spellForm.range')}>
        <NumberField
          aria-label={t('spellForm.range')}
          value={spell.range}
          min={0}
          step={5}
          onValueChange={(range) => change({ range })}
        />
      </Field>
      <SpellTiming spell={spell} change={change} />
      <Field label={t('spellForm.components')} wide group>
        <div className="flex gap-4">
          {COMPONENTS.map((c) => (
            <label key={c} className="flex items-center gap-1.5 text-sm uppercase">
              <Checkbox
                checked={spell.components.includes(c)}
                onCheckedChange={(on) => change({ components: toggleIn(spell.components, c, on === true) })}
              />
              {c}
            </label>
          ))}
        </div>
      </Field>
      <Field label={t('own.description')} wide>
        <Textarea rows={4} value={spell.description} onChange={(e) => change({ description: e.target.value })} />
      </Field>
    </>
  );
}

/** How long it lasts: the words, the rounds the engine counts, concentration and ritual. */
function SpellTiming({ spell, change }: Readonly<{ spell: Spell; change: SpellChange }>) {
  return (
    <>
      <Field label={t('spellForm.duration')}>
        <Input value={spell.duration} onChange={(e) => change({ duration: e.target.value })} />
      </Field>
      <Field label={t('spellForm.rounds')}>
        <NumberField
          aria-label={t('spellForm.rounds')}
          value={spell.rounds ?? 0}
          min={0}
          max={100000}
          onValueChange={(n) => change({ rounds: n || undefined })}
        />
      </Field>
      <Tick
        label={t('spellForm.concentration')}
        on={spell.concentration}
        onChange={(concentration) => change({ concentration })}
      />
      <Tick label={t('spellForm.ritual')} on={spell.ritual} onChange={(ritual) => change({ ritual })} />
    </>
  );
}
