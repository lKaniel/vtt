import { ABILITIES, type Ability, type CasterSheet, dropOwn, type Spell } from '@vtt/system-dnd5e';
import { setStat } from '../../play/token-edit.ts';
import { Button } from '../kit/button.tsx';
import { SelectField } from '../kit/select.tsx';
import { Field } from '../own/fields.tsx';
import { abilityName } from './AbilityRow.tsx';
import type { Props } from './SpellsTab.tsx';
import { t } from '../../i18n/index.ts';

// At the top of a spell's editor on the sheet: the ability this character
// casts it with (stats.spellAbilities, over the class's), and for a copy of
// a book spell the way back to the book one.

type Bar = Readonly<Pick<Props, 'value' | 'update'> & { spell: Spell; caster?: CasterSheet; fromBook: boolean }>;

/** The spell abilities with `spell` set to `ability`, or left to the class when it is its own again. */
function withAbility(current: Record<string, Ability> | undefined, spell: string, ability: string) {
  const { [spell]: _old, ...rest } = current ?? {};
  const next = ability ? { ...rest, [spell]: ability as Ability } : rest;
  return Object.keys(next).length ? next : undefined;
}

export function SpellCopyBar({ value, update, spell, caster, fromBook }: Bar) {
  const picked = value.stats?.spellAbilities?.[spell.id] ?? '';
  const pick = (v: string) =>
    update((d) => setStat(d, 'spellAbilities', withAbility(d.stats?.spellAbilities, spell.id, v)), false);
  const back = () => update((d) => dropOwn(d, 'spell', spell.id), true);
  return (
    <>
      {caster && (
        <Field label={t('spellForm.castWith')}>
          <SelectField
            value={picked}
            onValueChange={pick}
            options={[
              { value: '', label: t('spellForm.castWithDefault', { ability: abilityName(caster.ability) }) },
              ...ABILITIES.map((a) => ({ value: a, label: abilityName(a) })),
            ]}
          />
        </Field>
      )}
      {fromBook && (
        <div className="col-span-2 flex items-center gap-2 text-xs text-muted-foreground">
          <span className="flex-1">{t('spellForm.copyHint')}</span>
          <Button variant="outline" size="sm" onClick={back}>
            {t('spellForm.backToBook')}
          </Button>
        </div>
      )}
    </>
  );
}
