import { Trash2 } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import type { TvProfile } from '@/features/workspace/tv/profiles/index';
import type { TvRule } from '@/features/workspace/tv/scheduling/index';
import { t } from '@/i18n/index';
import { DayPicker } from './day-picker';
import { TimeSpan } from './time-span';

const LEVELS = [0.2, 0.3, 0.4, 0.5];

type Props = {
  rule: TvRule;
  position: number;
  profiles: TvProfile[];
  /** An earlier rule of the same kind takes part of this one's time. */
  overlapped: boolean;
  onChange: (change: Partial<TvRule>) => void;
  onRemove: () => void;
};

export function RuleRow({ rule, position, profiles, overlapped, onChange, onRemove }: Props) {
  const name = t('tvSetup.schedule.rule', {
    kind: t(`tvSetup.schedule.kind.${rule.kind}`),
    n: position,
  });
  return (
    <li className="flex flex-col gap-2 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{name}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t('tvSetup.schedule.remove', { name })}
          onClick={onRemove}
        >
          <Trash2 />
        </Button>
      </div>
      <DayPicker
        legend={t('tvSetup.schedule.days', { name })}
        value={rule.days}
        onChange={(days) => onChange({ days })}
      />
      <TimeSpan label={name} value={rule} onChange={({ from, to }) => onChange({ from, to })} />
      {rule.kind === 'profile' && (
        <FormSelect
          aria-label={t('tvSetup.schedule.profile', { name })}
          value={rule.profileId ?? ''}
          onChange={(event) => onChange({ profileId: event.target.value || null })}
        >
          <FormSelectOption value="">{t('tvSetup.schedule.noProfile')}</FormSelectOption>
          {profiles.map((profile) => (
            <FormSelectOption key={profile.id} value={profile.id}>
              {profile.name}
            </FormSelectOption>
          ))}
        </FormSelect>
      )}
      {rule.kind === 'dim' && (
        <FormSelect
          aria-label={t('tvSetup.schedule.level', { name })}
          value={rule.level}
          onChange={(event) => onChange({ level: Number(event.target.value) })}
        >
          {LEVELS.map((level) => (
            <FormSelectOption key={level} value={level}>
              {t('tvSetup.schedule.darker', { percent: level * 100 })}
            </FormSelectOption>
          ))}
        </FormSelect>
      )}
      {overlapped && <p className="text-sm text-warning">{t('tvSetup.schedule.overlap')}</p>}
    </li>
  );
}
