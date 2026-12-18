import type { FetchFailure } from '../data/api.ts';
import { failureKey, translator } from './messages.ts';

export const locale = Intl.DateTimeFormat().resolvedOptions().locale;
export const t = translator(locale);

/** What went wrong with the server, in words. */
export const failureText = (failure: FetchFailure) => t(failureKey[failure]);

export const formatPercent = (value: number) =>
  new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 }).format(value / 100);

export const formatDay = (iso: string) =>
  new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(
    new Date(iso),
  );

/** Time of day, with the date when it is not today. */
export function formatTime(iso: string, now: Date = new Date()) {
  const date = new Date(iso);
  const sameDay = date.toDateString() === now.toDateString();
  return new Intl.DateTimeFormat(locale, {
    ...(sameDay ? {} : { day: '2-digit', month: '2-digit' }),
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
