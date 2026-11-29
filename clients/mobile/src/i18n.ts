import { translator } from './messages.ts';

export const locale = Intl.DateTimeFormat().resolvedOptions().locale;
export const t = translator(locale);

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
