import { createInstance } from 'i18next';
import { locales, supportedLocales, type Locale } from '@homora/i18n';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next, useTranslation } from 'react-i18next';
import { createDateTime } from '@homora/utils';
import { readStorage, writeStorage } from '@/lib/app-storage';
import { readDatePreferences } from '@/lib/date-preferences';
import type { MessageKey } from './en';

export { apiError } from './api-errors';
export { locales };
export type { Locale };
export type { MessageKey };

/** Each language is a file of its own, downloaded only when it is on screen. */
const catalogs: Record<Locale, () => Promise<Record<string, string>>> = {
  en: async () => (await import('./en')).en,
  'pt-BR': async () => (await import('./pt-br')).ptBR,
};

const i18n = createInstance();
void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {},
    fallbackLng: 'en',
    supportedLngs: [...supportedLocales],
    initAsync: false,
    keySeparator: false,
    nsSeparator: false,
    interpolation: { prefix: '{', suffix: '}', escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'homora-locale',
      caches: [],
      convertDetectedLanguage: (language: string) =>
        language.toLowerCase().startsWith('pt') ? 'pt-BR' : language,
    },
  });

function applyDocumentLocale(locale: string) {
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
}
applyDocumentLocale(i18n.language);
i18n.on('languageChanged', applyDocumentLocale);

export function getLocale(): Locale {
  return i18n.language === 'pt-BR' ? 'pt-BR' : 'en';
}

/** Adds a language that is already in hand, as tests do. */
export function registerCatalog(locale: Locale, messages: Record<string, string>) {
  i18n.addResourceBundle(locale, 'translation', messages);
}

const isLoaded = (locale: Locale) => i18n.hasResourceBundle(locale, 'translation');

/** Downloads a language if needed. The app awaits the active one before its first render. */
export async function loadLocale(locale: Locale = getLocale()) {
  if (!isLoaded(locale)) registerCatalog(locale, await catalogs[locale]());
}

/** The language last asked for while it downloads, so a later choice wins. */
let wanted: Locale | null = null;

/** Re-reads the preferred locale from app storage (used when Playground boots or resets). */
export function syncStoredLocale(): Locale {
  const saved = readStorage('homora-locale');
  const next: Locale =
    saved === 'pt-BR' || saved === 'en'
      ? saved
      : typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('pt')
        ? 'pt-BR'
        : 'en';
  if (next !== getLocale()) {
    wanted = next;
    const apply = () => {
      if (wanted !== next) return;
      wanted = null;
      void i18n.changeLanguage(next);
    };
    if (isLoaded(next)) apply();
    else void loadLocale(next).then(apply, () => {});
  }
  return next;
}

export function setLocale(next: Locale) {
  if (next === (wanted ?? getLocale())) return;
  writeStorage('homora-locale', next);
  wanted = next;
  const apply = () => {
    if (wanted !== next) return;
    wanted = null;
    void i18n.changeLanguage(next);
  };
  if (isLoaded(next)) apply();
  else
    void loadLocale(next).then(apply, () => {
      // The download failed: the page stays in the language it has.
      if (wanted === next) wanted = null;
    });
}

/** Whether a message exists, for keys built from data such as API error codes. */
export function hasMessage(key: string): key is MessageKey {
  return i18n.exists(key);
}

export type Params = Record<string, string | number>;

/** Typed application keys; i18next resolves plurals and interpolates values. */
export function t(key: MessageKey, params?: Params): string {
  return i18n.t(key, params ?? {});
}

/** Translate a dynamic integration key, or display the integration's default text. */
export function tOr(key: string | undefined, fallback: string, params?: Params): string {
  return i18n.t(key ?? '', { ...params, defaultValue: fallback });
}

export function useI18n() {
  useTranslation(undefined, { i18n });
  return { t, locale: getLocale(), setLocale };
}

/** Dates in the language on screen, with this browser's date preferences. */
export const dates = () => createDateTime(getLocale(), readDatePreferences());

export const formatDateTime = (value: Date | string | number) =>
  dates().format(value, { dateStyle: 'short', timeStyle: 'short' });

/** "12/11 21:08": day, month and time, for events close enough that the year is obvious. */
export const formatShortDateTime = (value: Date | string | number) =>
  dates()
    .format(value, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    .replace(',', '');

export const formatTime = (value: Date | string | number) =>
  dates().format(value, { timeStyle: 'short' });

export type HourLabel = { time: string; offset: string };

/**
 * The time of each hour of a day-long list. Where the clocks changed, two different hours can read
 * alike; those also carry their offset from GMT.
 */
export function formatHours(values: readonly number[]): HourLabel[] {
  const times = values.map((value) => formatTime(value));
  return values.map((value, index) => {
    const time = times[index]!;
    const repeated = times.indexOf(time) !== times.lastIndexOf(time);
    return { time, offset: repeated ? gmtOffset(value) : '' };
  });
}

/** "GMT-4" or "GMT+10:30": how far the clock of the zone on screen is from GMT at that instant. */
function gmtOffset(value: number) {
  const { year, month, day, hour, minute } = dates().parts(value);
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  const ahead = (wall - (value - (value % 60_000))) / 60_000;
  const [hours, minutes] = [Math.floor(Math.abs(ahead) / 60), Math.abs(ahead) % 60];
  const rest = minutes ? `:${String(minutes).padStart(2, '0')}` : '';
  return `GMT${ahead < 0 ? '-' : '+'}${hours}${rest}`;
}

export const hourText = ({ time, offset }: HourLabel) => (offset ? `${time} ${offset}` : time);

/** A scheduled time follows the browser clock, even when event times use another zone. */
export const formatBrowserTime = (value: number) =>
  createDateTime(getLocale(), { ...readDatePreferences(), timeZone: '' }).format(value, {
    timeStyle: 'short',
  });

/** "3 minutes ago" for past instants; coarse on purpose (minutes, hours, days). */
export function formatAgo(value: Date | string | number, now = Date.now()) {
  const seconds = Math.max(0, Math.round((now - new Date(value).getTime()) / 1000));
  const rtf = new Intl.RelativeTimeFormat(getLocale(), { numeric: 'auto' });
  if (seconds < 60) return rtf.format(0, 'minute');
  if (seconds < 3600) return rtf.format(-Math.floor(seconds / 60), 'minute');
  if (seconds < 86_400) return rtf.format(-Math.floor(seconds / 3600), 'hour');
  return rtf.format(-Math.floor(seconds / 86_400), 'day');
}

/** "in 7 hours" for future instants, coarse like `formatAgo`. */
export function formatIn(value: Date | string | number, now = Date.now()) {
  const seconds = Math.max(0, Math.round((new Date(value).getTime() - now) / 1000));
  const rtf = new Intl.RelativeTimeFormat(getLocale(), { numeric: 'auto' });
  if (seconds < 60) return rtf.format(0, 'minute');
  if (seconds < 3600) return rtf.format(Math.floor(seconds / 60), 'minute');
  if (seconds < 86_400) return rtf.format(Math.floor(seconds / 3600), 'hour');
  return rtf.format(Math.floor(seconds / 86_400), 'day');
}

export const formatNumber = (value: number, options?: Intl.NumberFormatOptions) =>
  value.toLocaleString(getLocale(), options);

export const compareText = (a: string, b: string) => a.localeCompare(b, getLocale());
export const lower = (value: string) => value.toLocaleLowerCase(getLocale());
export const upper = (value: string) => value.toLocaleUpperCase(getLocale());
