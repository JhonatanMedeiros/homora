import { CloudSun, Droplets, MapPin, Wind } from 'lucide-react';
import { Skeleton } from '@homora/ui/skeleton';
import { useWidgetHost, shownFields } from '../../../ui/host.js';
import type { WidgetUI } from '../../../ui/types.js';
import { defaultWeatherConfig, widgetWeatherWidget, type WeatherConfig } from '../definition.js';
import { Editor } from './editor.js';
import { useWeatherReading, type WeatherReading } from './use-weather-reading.js';
import { ConditionIcon } from './weather-condition-icon.js';
import {
  errorMessageKey,
  formatForecastDate,
  formatFullForecastDate,
  formatShortTemp,
  formatTemp,
} from './weather-format.js';

export function WeatherView({ config }: { config: WeatherConfig }) {
  const { weather } = useWidgetHost();
  const reading = useWeatherReading(config, weather);
  return <WeatherContent config={config} reading={reading} />;
}

export function WeatherContent({
  config,
  reading,
}: {
  config: WeatherConfig;
  reading: WeatherReading;
}) {
  const { t, locale, dates, wide } = useWidgetHost();

  if (reading.status === 'unconfigured') {
    return <p className="text-sm text-muted-foreground">{t('weatherWidget.unconfigured')}</p>;
  }

  if (reading.status === 'loading') {
    return (
      <div role="status" aria-busy="true">
        <span className="sr-only">{t('weatherWidget.loading')}</span>
        <div aria-hidden="true" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-8 w-24 motion-reduce:animate-none" />
            <Skeleton className="h-4 w-28 motion-reduce:animate-none" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-14 w-full motion-reduce:animate-none" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (reading.status === 'error') {
    return (
      <p role="alert" className="text-sm break-words text-destructive">
        {t(errorMessageKey(reading.code))}
      </p>
    );
  }

  const { data, stale } = reading;
  const shows = shownFields(config);
  const locationLabel = config.locationName.trim() || data.location.name;
  const conditionText = t(`weatherWidget.condition.${data.current.condition}`);
  const today = data.daily[0];
  const forecastDays = data.daily.slice(0, wide ? 5 : 3);
  const numberFormatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const windUnit = data.unit === 'imperial' ? 'mph' : 'km/h';

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {stale && (
        <p role="status" className="text-xs text-muted-foreground">
          {t('weatherWidget.stale')}
        </p>
      )}

      <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <ConditionIcon
            condition={data.current.condition}
            isDay={data.current.isDay}
            className="size-12 shrink-0 rounded-xl bg-current/10 p-2"
          />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-semibold tracking-tight tabular-nums">
                {formatTemp(data.current.temperature, data.unit, locale)}
              </span>
              <span className="truncate text-sm text-muted-foreground">{conditionText}</span>
            </div>
            {locationLabel && (
              <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                <MapPin aria-hidden="true" className="size-3 shrink-0" />
                <span className="truncate">{locationLabel}</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-0.5 text-xs text-muted-foreground">
          {shows('highLow') && today && (
            <span
              className="tabular-nums"
              aria-label={t('weatherWidget.highLowLabel', {
                max: formatTemp(today.tempMax, data.unit, locale),
                min: formatTemp(today.tempMin, data.unit, locale),
              })}
            >
              {t('weatherWidget.highLow', {
                max: formatShortTemp(today.tempMax, locale),
                min: formatShortTemp(today.tempMin, locale),
              })}
            </span>
          )}
          {shows('feelsLike') && wide && data.current.feelsLike !== null && (
            <span className="tabular-nums">
              {t('weatherWidget.feelsLike', {
                temp: formatTemp(data.current.feelsLike, data.unit, locale),
              })}
            </span>
          )}
        </div>
      </div>

      {wide && (shows('humidity') || shows('wind')) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {shows('humidity') && data.current.humidity !== null && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Droplets aria-hidden="true" className="size-3.5 shrink-0" />
              {t('weatherWidget.humidity', {
                value: numberFormatter.format(data.current.humidity),
              })}
            </span>
          )}
          {shows('wind') && data.current.windSpeed !== null && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Wind aria-hidden="true" className="size-3.5 shrink-0" />
              {t('weatherWidget.wind', {
                value: numberFormatter.format(Math.round(data.current.windSpeed)),
                unit: windUnit,
              })}
            </span>
          )}
        </div>
      )}

      {shows('forecast') && forecastDays.length > 0 && (
        <ul
          aria-label={t('weatherWidget.forecastLabel')}
          className={
            wide
              ? 'grid min-w-0 grid-cols-2 gap-1.5 sm:grid-cols-5'
              : 'grid min-w-0 grid-cols-3 gap-1.5'
          }
        >
          {forecastDays.map((day) => {
            const dayLabel = formatForecastDate(day.date, dates, Boolean(wide));
            const fullDate = formatFullForecastDate(day.date, dates);
            const dayCondition = t(`weatherWidget.condition.${day.condition}`);
            const maxText = formatShortTemp(day.tempMax, locale);
            const minText = formatShortTemp(day.tempMin, locale);
            return (
              <li
                key={day.date}
                aria-label={t('weatherWidget.dayForecastLabel', {
                  date: fullDate,
                  condition: dayCondition,
                  max: formatTemp(day.tempMax, data.unit, locale),
                  min: formatTemp(day.tempMin, data.unit, locale),
                })}
                className="flex min-w-0 flex-col items-center gap-1 rounded-md border bg-card/50 px-2 py-1.5 text-center"
              >
                <span className="w-full truncate text-xs font-medium">{dayLabel}</span>
                <ConditionIcon condition={day.condition} isDay={true} className="size-4" />
                <span className="text-xs tabular-nums">
                  <span className="font-medium">{maxText}</span>{' '}
                  <span className="text-muted-foreground">{minText}</span>
                </span>
                {wide && day.precipitationProbability !== null && (
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {t('weatherWidget.precipitation', {
                      value: numberFormatter.format(day.precipitationProbability),
                    })}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <p className="truncate text-[11px] text-muted-foreground">{data.provider.attribution}</p>
    </div>
  );
}

export const widgetUI: WidgetUI = {
  name: 'pageWidgets.widgetWeather',
  description: 'pageWidgets.widgetWeatherDesc',
  category: 'utilities',
  keywords: [
    'weather',
    'forecast',
    'temperature',
    'rain',
    'clima',
    'tempo',
    'previsão',
    'temperatura',
  ],
  defaultConfig: defaultWeatherConfig,
  parse: widgetWeatherWidget.parseConfig,
  View: ({ config }) => <WeatherView config={config as WeatherConfig} />,
  Editor: ({ config, onChange }) => <Editor config={config as WeatherConfig} onChange={onChange} />,
  Gallery: () => <CloudSun aria-hidden="true" />,
  canSubmit: (config) => widgetWeatherWidget.parseConfig(config) !== null,
};
