import {
  ABILITIES,
  type Ability,
  type Character,
  characterClasses,
  classLevels,
  levelDown,
  levelDownPlan,
  totalLevel,
} from '@vtt/system-dnd5e';
import { useState } from 'react';
import { gameContent } from '../../content/content.ts';
import { t } from '../../i18n/index.ts';
import { Button } from '../kit/button.tsx';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../kit/dialog.tsx';
import { NumberField } from '../kit/number-field.tsx';
import { SelectField } from '../kit/select.tsx';
import { useSaveCharacter } from '../creator/use-save.ts';
import type { SheetProps } from './sheet-props.ts';

// The sheet's Level down: one level less in a class the character has. A
// character made with the creator saves its build a level lower (the rules
// in system-dnd5e level-down.ts take back what the level brought); any other
// asks the server (level-actions.ts), which takes back what the level up
// gave as the character remembers it. A level gained before levels were
// remembered shows its average hit points and no ability points, for the
// player to put right before it goes.

type Props = Readonly<
  Pick<SheetProps, 'session' | 'kind' | 'value' | 'sheet'> & {
    /** The character's build, when it was made with the creator. */
    build?: Character;
    onSaved: () => void;
    onClose: () => void;
  }
>;

/** The classes it has, with their levels: "Fighter 3". */
function classesOf({ value, sheet, build }: Props): { value: string; label: string; level: number }[] {
  if (build) return characterClasses(build).map((k) => ({ value: k.class, label: k.class, level: k.level }));
  return classLevels({ stats: value.stats }, gameContent(sheet.edition)).map((l) => ({
    value: l.cls?.id ?? l.id,
    label: l.cls?.name ?? l.id,
    level: l.level,
  }));
}

/** The level down's working state: the class picked, what goes, and the step that takes it. */
function useLevelDown(props: Props) {
  const { session, kind, value, build, onSaved, onClose } = props;
  const classes = classesOf(props);
  const [classId, setClassId] = useState(classes.at(-1)?.value ?? '');
  const saving = useSaveCharacter(session.gameId ?? '', () => {
    onSaved();
    onClose();
  });
  const [problem, next] = lowered(build, classId);
  const plan = build ? undefined : levelDownPlan(value.stats ?? {}, classId, gameContent(props.sheet.edition));
  const [given, setGiven] = useState<TakeBack | undefined>();
  const taking = given?.classId === classId ? given : { classId, hp: plan?.hp ?? 0, improvement: {} };
  const confirm = () => {
    if (next) {
      saving.save(next);
      return;
    }
    const target = kind === 'token' ? { token: value.id } : { actor: value.id };
    const extra = plan?.recorded ? {} : { hp: taking.hp, improvement: taking.improvement };
    session.requests.levelDown({ ...target, class: classId, ...extra });
    onClose();
  };
  return { classes, classId, setClassId, saving, problem, plan, taking, setGiven, confirm };
}

export function LevelDownDialog(props: Props) {
  const { value, build, onClose } = props;
  const { classes, classId, setClassId, saving, problem, plan, taking, setGiven, confirm } = useLevelDown(props);
  const { busy, error } = saving;
  const from = classes.reduce((n, c) => n + c.level, 0);
  const title = t('levelDown.title', { name: value.name });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[min(480px,calc(100vw-32px))]" aria-label={title}>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>
          {t('levelDown.goesTo', { from, to: from - 1 })} {build ? t('levelDown.built') : actorText(plan)}
        </DialogDescription>
        {classes.length > 1 && (
          <SelectField
            value={classId}
            aria-label={t('levelUp.class')}
            onValueChange={setClassId}
            options={classes.map((c) => ({ value: c.value, label: `${capital(c.label)} ${c.level}` }))}
          />
        )}
        {plan && !plan.recorded && <TakeBackFields value={taking} onChange={setGiven} />}
        {(problem ?? error) && <p className="text-sm text-destructive">{problem ?? error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('levelUp.cancel')}
          </Button>
          <Button disabled={busy || !!problem || from <= 1} onClick={confirm}>
            {t('levelDown.confirm', { level: from - 1 })}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** What the player says a level with no record gave, for the class picked. */
interface TakeBack {
  classId: string;
  hp: number;
  improvement: Partial<Record<Ability, number>>;
}

const actorText = (plan: { recorded: boolean; hp: number } | undefined) =>
  plan?.recorded ? t('levelDown.recorded', { hp: plan.hp }) : t('levelDown.unrecorded');

/** The hit points and ability points an unrecorded level gave, started at the average and none. */
function TakeBackFields({ value, onChange }: Readonly<{ value: TakeBack; onChange: (v: TakeBack) => void }>) {
  return (
    <div className="grid grid-cols-3 gap-2" data-slot="level-take-back">
      <label className="col-span-3 flex items-center gap-2 text-sm">
        <span className="flex-1">{t('levelDown.hp')}</span>
        <NumberField
          aria-label={t('levelDown.hp')}
          className="w-32"
          value={value.hp}
          min={0}
          max={100}
          onValueChange={(hp) => onChange({ ...value, hp })}
        />
      </label>
      <span className="col-span-3 text-sm text-muted-foreground">{t('levelDown.points')}</span>
      {ABILITIES.map((a) => (
        <label key={a} className="flex items-center gap-1 text-sm">
          <span className="w-9 uppercase">{a}</span>
          <NumberField
            aria-label={t('levelDown.pointsIn', { ability: a.toUpperCase() })}
            value={value.improvement[a] ?? 0}
            min={0}
            max={2}
            onValueChange={(n) => onChange({ ...value, improvement: { ...value.improvement, [a]: n || undefined } })}
          />
        </label>
      ))}
    </div>
  );
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The build a level lower, or why it can't be; nothing to work out for a character without a build. */
function lowered(build: Character | undefined, classId: string): [string | undefined, Character | undefined] {
  if (!build || totalLevel(build) <= 1) return [undefined, undefined];
  try {
    return [undefined, levelDown(build, classId)];
  } catch (e) {
    return [(e as Error).message, undefined];
  }
}
