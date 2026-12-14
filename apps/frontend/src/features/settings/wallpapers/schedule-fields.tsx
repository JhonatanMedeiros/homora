import { useId } from 'react';
import {
  BROWSER_TIME_ZONE,
  HEMISPHERES,
  isDaylightWindow,
  isTimeZone,
  type WallpaperPlan,
} from '@homora/shared';
import { Input } from '@homora/ui/input';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { SettingRow } from '@/components/setting-row';
import { t } from '@/i18n';
import { browserTimeZone } from '../wallpaper-runtime';

export type WeatherWidget = { id: number; name: string };

/** What a schedule needs to read the clock and the sky. */
export function ScheduleFields({
  plan,
  widgets,
  onChange,
}: {
  plan: WallpaperPlan;
  widgets: readonly WeatherWidget[];
  onChange: (plan: WallpaperPlan) => void;
}) {
  const id = useId();
  const follows = plan.timeZone === BROWSER_TIME_ZONE;
  return (
    <div className="flex flex-col divide-y rounded-lg border">
      <SettingRow label={t('wallpapers.timeZone')} description={t('wallpapers.timeZoneHint')}>
        <div className="flex w-full flex-col gap-2 sm:w-64">
          <FormSelect
            aria-label={t('wallpapers.timeZone')}
            value={follows ? BROWSER_TIME_ZONE : 'fixed'}
            onChange={(event) =>
              onChange({
                ...plan,
                timeZone:
                  event.target.value === BROWSER_TIME_ZONE ? BROWSER_TIME_ZONE : browserTimeZone(),
              })
            }
          >
            <FormSelectOption value={BROWSER_TIME_ZONE}>
              {t('wallpapers.timeZoneBrowser')}
            </FormSelectOption>
            <FormSelectOption value="fixed">{t('wallpapers.timeZoneFixed')}</FormSelectOption>
          </FormSelect>
          {!follows && (
            <>
              <Input
                aria-label={t('wallpapers.timeZoneName')}
                aria-invalid={!isTimeZone(plan.timeZone)}
                list={`${id}-zones`}
                value={plan.timeZone}
                onChange={(event) => onChange({ ...plan, timeZone: event.target.value })}
              />
              <datalist id={`${id}-zones`}>
                {Intl.supportedValuesOf('timeZone').map((zone) => (
                  <option key={zone} value={zone} />
                ))}
              </datalist>
            </>
          )}
        </div>
      </SettingRow>
      <SettingRow label={t('wallpapers.hemisphere')} description={t('wallpapers.hemisphereHint')}>
        <FormSelect
          aria-label={t('wallpapers.hemisphere')}
          className="sm:w-40"
          value={plan.hemisphere}
          onChange={(event) =>
            onChange({ ...plan, hemisphere: event.target.value as WallpaperPlan['hemisphere'] })
          }
        >
          {HEMISPHERES.map((hemisphere) => (
            <FormSelectOption key={hemisphere} value={hemisphere}>
              {t(`wallpapers.hemisphere.${hemisphere}`)}
            </FormSelectOption>
          ))}
        </FormSelect>
      </SettingRow>
      <SettingRow label={t('wallpapers.daylightHours')} description={t('wallpapers.daylightHint')}>
        <div className="flex flex-col gap-1">
          <div className="flex gap-2">
            {(['dayStart', 'dayEnd'] as const).map((end) => (
              <Input
                key={end}
                type="time"
                className="w-32"
                aria-label={t(`wallpapers.${end}`)}
                aria-invalid={!isDaylightWindow(plan.dayStart, plan.dayEnd)}
                value={plan[end]}
                onChange={(event) => onChange({ ...plan, [end]: event.target.value })}
              />
            ))}
          </div>
          {!isDaylightWindow(plan.dayStart, plan.dayEnd) && (
            <p role="alert" className="text-sm text-destructive">
              {t('wallpapers.daylightInvalid')}
            </p>
          )}
        </div>
      </SettingRow>
      <SettingRow label={t('wallpapers.weatherSource')} description={t('wallpapers.weatherHint')}>
        <FormSelect
          aria-label={t('wallpapers.weatherSource')}
          className="sm:w-64"
          value={plan.weatherWidgetId ?? ''}
          onChange={(event) => {
            const { weatherWidgetId: _previous, ...rest } = plan;
            const widget = Number(event.target.value);
            onChange(widget ? { ...rest, weatherWidgetId: widget } : rest);
          }}
        >
          <FormSelectOption value="">{t('wallpapers.weatherNone')}</FormSelectOption>
          {widgets.map((widget) => (
            <FormSelectOption key={widget.id} value={widget.id}>
              {widget.name}
            </FormSelectOption>
          ))}
        </FormSelect>
      </SettingRow>
    </div>
  );
}
