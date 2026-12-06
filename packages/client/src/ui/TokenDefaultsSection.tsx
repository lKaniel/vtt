import type { GameSettings } from '@vtt/system-dnd5e';
import { type MessageKey, t } from '../i18n/index.ts';
import { Button } from './kit/button.tsx';
import { Label } from './kit/label.tsx';
import { SelectField } from './kit/select.tsx';
import { modeOptions } from './sheet/SheetLook.tsx';

// The GM's new token defaults in the game settings (token-defaults.ts in the
// system): everyone's ownership level, when name and bars show and whether
// they link to their actor on new actors and tokens, and a button that sets them on everything already there.

type TokenDefaults = Pick<GameSettings, 'tokenOwnership' | 'tokenName' | 'tokenBars' | 'tokenLinked'>;

const LEVELS: readonly [GameSettings['tokenOwnership'], MessageKey][] = [
  ['none', 'tokenTab.none'],
  ['limited', 'tokenTab.limited'],
  ['observer', 'tokenTab.observer'],
];

function Row({
  label,
  value,
  options,
  onChange,
}: Readonly<{
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (v: string) => void;
}>) {
  return (
    <Label className="grid grid-cols-[1fr_minmax(0,1.3fr)] items-center gap-2">
      {label}
      <SelectField value={value} onValueChange={onChange} options={options} aria-label={label} />
    </Label>
  );
}

/** GM: what new actors and tokens start with, and setting it on all of them. */
export function TokenDefaultsSection({
  value,
  onChange,
  onApply,
}: Readonly<{ value: TokenDefaults; onChange: (next: Partial<TokenDefaults>) => void; onApply: () => void }>) {
  const modes = modeOptions();
  return (
    <div className="flex flex-col gap-2" role="group" aria-label={t('settings.tokens')} data-slot="token-defaults">
      <span className="font-display text-xs tracking-wider text-muted-foreground">{t('settings.tokens')}</span>
      <span className="muted -mt-1 text-xs">{t('settings.tokensHint')}</span>
      <Row
        label={t('settings.tokenOwnership')}
        value={value.tokenOwnership}
        options={LEVELS.map(([v, key]) => ({ value: v, label: t(key) }))}
        onChange={(v) => onChange({ tokenOwnership: v as TokenDefaults['tokenOwnership'] })}
      />
      <Row
        label={t('look.name')}
        value={value.tokenName}
        options={modes}
        onChange={(v) => onChange({ tokenName: v as TokenDefaults['tokenName'] })}
      />
      <Row
        label={t('look.bars')}
        value={value.tokenBars}
        options={modes}
        onChange={(v) => onChange({ tokenBars: v as TokenDefaults['tokenBars'] })}
      />
      <Row
        label={t('settings.tokenLinked')}
        value={value.tokenLinked}
        options={[
          { value: 'on', label: t('settings.tokenLinked.on') },
          { value: 'off', label: t('settings.tokenLinked.off') },
        ]}
        onChange={(v) => onChange({ tokenLinked: v as TokenDefaults['tokenLinked'] })}
      />
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        title={t('settings.tokensApplyHint')}
        onClick={onApply}
      >
        {t('settings.tokensApply')}
      </Button>
    </div>
  );
}
