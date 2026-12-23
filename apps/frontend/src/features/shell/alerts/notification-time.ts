import { formatDateTime, formatTime, dates } from '@/i18n/index';

/** The time alone for today's entries, with the date for older ones. */
export function formatWhen(value: number) {
  return dates().dayKey(value) === dates().dayKey(Date.now())
    ? formatTime(value)
    : formatDateTime(value);
}
