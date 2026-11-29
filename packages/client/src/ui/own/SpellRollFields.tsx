import { PlusIcon } from 'lucide-react';
import { AbilitySchema, AreaSchema, type Damage, DamageTypeSchema, type Spell } from '@vtt/system-dnd5e';
import { landingOf, setArea, setLanding, setUpcast, setZone } from '../../content/spell-edit.ts';
import { Button } from '../kit/button.tsx';
import { NumberField } from '../kit/number-field.tsx';
import { SelectField } from '../kit/select.tsx';
import { RemoveButton } from '../RemoveButton.tsx';
import { choices, Field, type SpellChange, type SpellReplace, Tick } from './fields.tsx';
import { FormulaField, FormulaInput } from './FormulaInput.tsx';
import { type MessageKey, t } from '../../i18n/index.ts';

// The homemade spell editor's Reach and Roll tabs: whom it reaches, then
// how it lands and what it deals or heals, at higher slots too.

type Parts = Readonly<{ spell: Spell; replace: SpellReplace; change: SpellChange }>;

const SHAPES: Record<string, MessageKey> = {
  '': 'spellForm.noArea',
  sphere: 'spellForm.sphere',
  emanation: 'spellForm.emanation',
  cone: 'spellForm.cone',
  cube: 'spellForm.cube',
  line: 'spellForm.line',
};
const shapeOptions = () => ['', ...AreaSchema.shape.shape.options].map((v) => ({ value: v, label: t(SHAPES[v]!) }));
const TYPES = choices(DamageTypeSchema.options);

/** Targets, the area and whether it stays. */
export function SpellReachFields({ spell, replace, change }: Parts) {
  const area = spell.area;
  return (
    <>
      <Field label={t('spellForm.targets')}>
        <NumberField
          aria-label={t('spellForm.targets')}
          value={spell.targets}
          min={0}
          max={20}
          onValueChange={(targets) => change({ targets })}
        />
      </Field>
      <Field label={t('spellForm.area')}>
        <SelectField
          value={area?.shape ?? ''}
          onValueChange={(v) => replace(setArea(spell, { shape: (v || undefined) as never }))}
          options={shapeOptions()}
        />
      </Field>
      {area && (
        <>
          <Field label={t('spellForm.size')}>
            <NumberField
              aria-label={t('spellForm.size')}
              value={area.size}
              min={5}
              step={5}
              onValueChange={(size) => replace(setArea(spell, { size }))}
            />
          </Field>
          {area.shape === 'line' && (
            <Field label={t('spellForm.width')}>
              <NumberField
                aria-label={t('spellForm.width')}
                value={area.width}
                min={5}
                step={5}
                onValueChange={(width) => replace(setArea(spell, { width }))}
              />
            </Field>
          )}
          <Tick
            label={t('spellForm.sparesAllies')}
            on={spell.spares === 'allies'}
            onChange={(on) => change({ spares: on ? 'allies' : undefined })}
          />
          <Tick label={t('spellForm.zone')} on={!!spell.zone} onChange={(on) => replace(setZone(spell, on))} />
          {spell.zone && (
            <Tick
              label={t('spellForm.zoneOnCast')}
              on={spell.zone.onCast}
              onChange={(onCast) => replace(setZone(spell, true, { onCast }))}
            />
          )}
        </>
      )}
      <p className="col-span-2 text-xs text-muted-foreground">{t('spellForm.reachHint')}</p>
    </>
  );
}

/** The attack or save, damage rows, healing, beams, cantrip growth and upcasting. */
export function SpellRollFields({ spell, replace, change }: Parts) {
  return (
    <>
      <Landing spell={spell} replace={replace} change={change} />
      <DamageRows spell={spell} replace={replace} />
      <FormulaField
        label={t('spellForm.heal')}
        kind="dice"
        value={spell.heal ?? ''}
        placeholder={t('spellForm.healHint')}
        onValueChange={(text) => change({ heal: text || undefined })}
      />
      <Tick label={t('spellForm.healMod')} on={spell.healMod} onChange={(healMod) => change({ healMod })} />
      <FormulaField
        label={t('spellForm.tempHp')}
        kind="dice"
        value={spell.tempHp ?? ''}
        placeholder={t('spellForm.healHint')}
        onValueChange={(text) => change({ tempHp: text || undefined })}
      />
      <Field label={t('spellForm.beams')}>
        <NumberField
          aria-label={t('spellForm.beams')}
          value={spell.beams ?? 1}
          min={1}
          max={20}
          onValueChange={(n) => change({ beams: n > 1 ? n : undefined })}
        />
      </Field>
      <Growth spell={spell} replace={replace} change={change} />
    </>
  );
}

function Landing({ spell, replace, change }: Parts) {
  const options = [
    { value: '', label: t('spellForm.always') },
    { value: 'attack-melee', label: t('spellForm.melee') },
    { value: 'attack-ranged', label: t('spellForm.ranged') },
    ...AbilitySchema.options.map((a) => ({
      value: `save-${a}`,
      label: t('spellForm.save', { ability: a.toUpperCase() }),
    })),
  ];
  const save = spell.save;
  return (
    <>
      <Field label={t('spellForm.lands')}>
        <SelectField value={landingOf(spell)} onValueChange={(v) => replace(setLanding(spell, v))} options={options} />
      </Field>
      {save ? (
        <Field label={t('spellForm.onSave')}>
          <SelectField
            value={save.onSave}
            onValueChange={(v) => change({ save: { ...save, onSave: v as 'half' } })}
            options={[
              { value: 'half', label: t('spellForm.half') },
              { value: 'none', label: t('spellForm.nothing') },
            ]}
          />
        </Field>
      ) : (
        <Tick label={t('spellForm.autoHit')} on={spell.autoHit} onChange={(autoHit) => change({ autoHit })} />
      )}
    </>
  );
}

function DamageRows({ spell, replace }: Readonly<{ spell: Spell; replace: SpellReplace }>) {
  const rows = spell.damage;
  // A row cleared while typing isn't saved until it has dice again (the schema says why).
  const list = (damage: Damage[]) => replace({ ...spell, damage });
  const set = (i: number, row: Damage) => list(rows.map((r, j) => (j === i ? row : r)));
  return (
    <Field label={t('spellForm.damage')} wide group>
      {rows.map((row, i) => (
        <div key={i} className="flex items-start gap-2">
          <FormulaInput
            aria-label={t('spellForm.damageDice')}
            className="w-36"
            kind="dice"
            value={row.dice}
            placeholder={t('spellForm.damageHint')}
            onValueChange={(dice) => set(i, { ...row, dice })}
          />
          <SelectField
            aria-label={t('spellForm.damageType')}
            className="flex-1"
            value={row.type}
            onValueChange={(v) => set(i, { ...row, type: v as Damage['type'] })}
            options={TYPES}
          />
          <RemoveButton onClick={() => list(rows.filter((_, j) => j !== i))} />
        </div>
      ))}
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        onClick={() => list([...rows, { dice: '1d6', type: 'force' }])}
      >
        <PlusIcon /> {t('spellForm.addDamage')}
      </Button>
    </Field>
  );
}

/** How it grows: a cantrip by character level, a leveled spell per slot level above its own. */
function Growth({ spell, replace, change }: Parts) {
  if (spell.level === 0)
    return (
      <Field label={t('spellForm.cantrip')}>
        <SelectField
          value={spell.cantrip ?? ''}
          onValueChange={(v) => change({ cantrip: (v || undefined) as Spell['cantrip'] })}
          options={[
            { value: '', label: t('spellForm.noGrowth') },
            { value: 'dice', label: t('spellForm.moreDice') },
            { value: 'beams', label: t('spellForm.moreBeams') },
          ]}
        />
      </Field>
    );
  const up = spell.upcast ?? {};
  const text = (key: 'damage' | 'heal', label: MessageKey) => (
    <FormulaField
      label={t(label)}
      kind="dice"
      value={up[key] ?? ''}
      placeholder={t('spellForm.damageHint')}
      onValueChange={(text) => replace(setUpcast(spell, { [key]: text }))}
    />
  );
  const count = (key: 'targets' | 'beams', label: MessageKey) => (
    <Field label={t(label)}>
      <NumberField
        aria-label={t(label)}
        value={up[key] ?? 0}
        min={0}
        max={10}
        onValueChange={(n) => replace(setUpcast(spell, { [key]: n }))}
      />
    </Field>
  );
  return (
    <>
      <p className="col-span-2 font-display text-xs tracking-wider text-gold">{t('spellForm.upcast')}</p>
      {text('damage', 'spellForm.upDamage')}
      {text('heal', 'spellForm.upHeal')}
      {count('targets', 'spellForm.upTargets')}
      {count('beams', 'spellForm.upBeams')}
    </>
  );
}
