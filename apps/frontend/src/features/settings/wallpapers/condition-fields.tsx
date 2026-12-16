import { useId } from 'react';
import { DAYLIGHT_PHASES, SEASONS, WEATHER_GROUPS, type WallpaperCondition } from '@homora/shared';
import { Input } from '@homora/ui/input';
import { CheckboxLabel } from '@/components/checkbox-label';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t, type MessageKey } from '@/i18n';
import { weekdayName } from './names';

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

const STARTERS: Record<WallpaperCondition['type'], WallpaperCondition> = {
  always: { type: 'always' },
  time: { type: 'time', from: '18:00', to: '07:00' },
  daylight: { type: 'daylight', phase: 'night' },
  season: { type: 'season', season: 'summer' },
  sky: { type: 'sky', sky: ['rain'] },
};

const toggled = <T,>(items: readonly T[], all: readonly T[], item: T) =>
  all.filter((value) => (value === item) !== items.includes(value));

/** When a rule applies. */
export function ConditionFields({
  name,
  when,
  onChange,
}: {
  name: string;
  when: WallpaperCondition;
  onChange: (when: WallpaperCondition) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <FormSelect
        aria-label={t('wallpapers.when', { name })}
        className="w-48"
        value={when.type}
        onChange={(event) => onChange(STARTERS[event.target.value as WallpaperCondition['type']])}
      >
        {Object.keys(STARTERS).map((type) => (
          <FormSelectOption key={type} value={type}>
            {t(`wallpapers.condition.${type}` as MessageKey)}
          </FormSelectOption>
        ))}
      </FormSelect>
      {when.type === 'time' && (
        <>
          {(['from', 'to'] as const).map((end) => (
            <Input
              key={end}
              type="time"
              required
              className="w-32"
              aria-label={t(`wallpapers.${end}`, { name })}
              value={when[end]}
              onChange={(event) => onChange({ ...when, [end]: event.target.value })}
            />
          ))}
          <fieldset className="flex w-full flex-wrap gap-3">
            <legend className="sr-only">{t('wallpapers.days', { name })}</legend>
            {WEEKDAYS.map((day) => (
              <CheckboxLabel
                key={day}
                id={`${id}-day-${day}`}
                checked={(when.days ?? WEEKDAYS).includes(day)}
                onChange={() => {
                  const days = toggled(when.days ?? WEEKDAYS, WEEKDAYS, day);
                  // The whole week is the same as no restriction.
                  const { days: _previous, ...window } = when;
                  onChange(days.length === WEEKDAYS.length ? window : { ...window, days });
                }}
              >
                {weekdayName(day)}
              </CheckboxLabel>
            ))}
          </fieldset>
        </>
      )}
      {when.type === 'daylight' && (
        <FormSelect
          aria-label={t('wallpapers.phase', { name })}
          className="w-32"
          value={when.phase}
          onChange={(event) =>
            onChange({ ...when, phase: event.target.value as typeof when.phase })
          }
        >
          {DAYLIGHT_PHASES.map((phase) => (
            <FormSelectOption key={phase} value={phase}>
              {t(`wallpapers.phase.${phase}`)}
            </FormSelectOption>
          ))}
        </FormSelect>
      )}
      {when.type === 'season' && (
        <FormSelect
          aria-label={t('wallpapers.season', { name })}
          className="w-32"
          value={when.season}
          onChange={(event) =>
            onChange({ ...when, season: event.target.value as typeof when.season })
          }
        >
          {SEASONS.map((season) => (
            <FormSelectOption key={season} value={season}>
              {t(`wallpapers.season.${season}`)}
            </FormSelectOption>
          ))}
        </FormSelect>
      )}
      {when.type === 'sky' && (
        <fieldset className="flex w-full flex-wrap gap-3">
          <legend className="sr-only">{t('wallpapers.sky', { name })}</legend>
          {WEATHER_GROUPS.map((group) => (
            <CheckboxLabel
              key={group}
              id={`${id}-${group}`}
              checked={when.sky.includes(group)}
              onChange={() => onChange({ ...when, sky: toggled(when.sky, WEATHER_GROUPS, group) })}
            >
              {t(`wallpapers.weather.${group}`)}
            </CheckboxLabel>
          ))}
        </fieldset>
      )}
    </div>
  );
}
