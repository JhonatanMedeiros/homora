import type { DateTime } from '@homora/utils';
import type { WeatherUnit } from '../../../weather.js';
import type { WeatherErrorCode } from '../../../ui/host.js';

export function errorMessageKey(code: WeatherErrorCode): string {
  switch (code) {
    case 'provider-not-configured':
      return 'weatherWidget.providerNotConfigured';
    case 'provider-auth-failed':
      return 'weatherWidget.providerAuthFailed';
    case 'rate-limited':
      return 'weatherWidget.rateLimited';
    default:
      return 'weatherWidget.error';
  }
}

export function formatTemp(value: number, unit: WeatherUnit, locale: string): string {
  const formatted = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(
    Math.round(value),
  );
  return `${formatted}${unit === 'imperial' ? '°F' : '°C'}`;
}

export function formatShortTemp(value: number, locale: string): string {
  const formatted = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(
    Math.round(value),
  );
  return `${formatted}°`;
}

export function formatForecastDate(dateStr: string, dates: DateTime, wide: boolean): string {
  const date = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return dates.format(
    date,
    wide
      ? { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }
      : { weekday: 'short', timeZone: 'UTC' },
  );
}

export function formatFullForecastDate(dateStr: string, dates: DateTime): string {
  const date = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return dates.format(date, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
