/** `Intl` formatting with a person's date order, hour format and time zone applied on top. */

import { toZonedInput, zonedDayKey, zonedInputToInstant, zonedParts } from './zoned-time.js';

export const DATE_ORDERS = ['auto', 'dmy', 'mdy', 'ymd'] as const;
export const HOUR_FORMATS = ['auto', '12h', '24h'] as const;

export type DatePreferences = {
  dateOrder: (typeof DATE_ORDERS)[number];
  hourFormat: (typeof HOUR_FORMATS)[number];
  /** An IANA zone, or empty for the runtime's own. */
  timeZone: string;
};

export const defaultDatePreferences: DatePreferences = {
  dateOrder: 'auto',
  hourFormat: 'auto',
  timeZone: '',
};

type Instant = Date | string | number;

export type DateTime = ReturnType<typeof createDateTime>;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(locale: string | undefined, options: Intl.DateTimeFormatOptions) {
  const key = JSON.stringify([locale, options, options.timeZone ?? currentZone()]);
  let found = formatters.get(key);
  if (!found) formatters.set(key, (found = new Intl.DateTimeFormat(locale, options)));
  return found;
}

const currentZone = () => new Intl.DateTimeFormat().resolvedOptions().timeZone;

const showsHour = (options: Intl.DateTimeFormatOptions) =>
  options.hour !== undefined || options.timeStyle !== undefined;

const showsDayAndMonth = (options: Intl.DateTimeFormatOptions) =>
  options.dateStyle !== undefined || (options.day !== undefined && options.month !== undefined);

/** A month written as a word keeps the language; only English has a locale for each order. */
function localeFor(locale: string | undefined, order: DatePreferences['dateOrder']) {
  if (!locale?.startsWith('en')) return locale;
  return order === 'mdy' ? 'en-US' : 'en-GB';
}

const join = (parts: Intl.DateTimeFormatPart[]) => parts.map((part) => part.value).join('');

/** Rewrites the numeric day, month and year in the chosen order, leaving the rest as it was. */
function reorder(
  parts: Intl.DateTimeFormatPart[],
  at: Date,
  order: 'dmy' | 'mdy' | 'ymd',
  timeZone: string,
) {
  const dated = parts.flatMap(({ type }, index) =>
    type === 'day' || type === 'month' || type === 'year' ? [index] : [],
  );
  const { year, month, day } = zonedParts(at, timeZone);
  const withYear = parts.some((part) => part.type === 'year');
  const d = String(day).padStart(2, '0');
  const m = String(month).padStart(2, '0');
  const y = String(year).padStart(4, '0');
  const text =
    order === 'ymd'
      ? [...(withYear ? [y] : []), m, d].join('-')
      : [...(order === 'dmy' ? [d, m] : [m, d]), ...(withYear ? [y] : [])].join('/');
  return join(parts.slice(0, dated[0])) + text + join(parts.slice(dated.at(-1)! + 1));
}

/**
 * Options a caller sets explicitly (a zone, an hour cycle) win over the preferences. With every
 * preference on automatic the output is exactly that of `Intl.DateTimeFormat`.
 */
export function createDateTime(
  locale: string | undefined,
  preferences: DatePreferences = defaultDatePreferences,
) {
  const { dateOrder, hourFormat, timeZone } = preferences;

  const format = (at: Instant, options: Intl.DateTimeFormatOptions = {}): string => {
    const date = new Date(at);
    const applied: Intl.DateTimeFormatOptions = { ...options };
    const zone = options.timeZone ?? (timeZone || undefined);
    if (zone) applied.timeZone = zone;
    if (
      hourFormat !== 'auto' &&
      showsHour(options) &&
      options.hour12 === undefined &&
      options.hourCycle === undefined
    )
      applied.hourCycle = hourFormat === '12h' ? 'h12' : 'h23';
    if (dateOrder === 'auto' || !showsDayAndMonth(options))
      return formatter(locale, applied).format(date);
    const parts = formatter(locale, applied).formatToParts(date);
    const month = parts.find((part) => part.type === 'month');
    if (month && /^\d+$/u.test(month.value)) return reorder(parts, date, dateOrder, zone ?? '');
    return formatter(localeFor(locale, dateOrder), applied).format(date);
  };

  return {
    format,
    /** The zone dates are shown in. */
    zone: () => timeZone || currentZone(),
    /** `YYYY-MM-DD` of the day an instant falls on, for grouping. */
    dayKey: (at: Instant) => zonedDayKey(at, timeZone),
    parts: (at: Instant) => zonedParts(at, timeZone),
    toInput: (at: Instant) => toZonedInput(at, timeZone),
    /** NaN when the value is incomplete or names a time the clock skips. */
    fromInput: (value: string) => zonedInputToInstant(value, timeZone),
  };
}
