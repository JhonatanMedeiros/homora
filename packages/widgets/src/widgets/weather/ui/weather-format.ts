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

export function formatForecastDate(dateStr: string, locale: string, wide: boolean): string {
  const date = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat(
    locale,
    wide
      ? { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }
      : { weekday: 'short', timeZone: 'UTC' },
  ).format(date);
}

export function formatFullForecastDate(dateStr: string, locale: string): string {
  const date = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}
