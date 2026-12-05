import { formatDateTime, formatTime } from '@/i18n';

/** The time alone for today's entries, with the date for older ones. */
export function formatWhen(value: number) {
  return new Date(value).toDateString() === new Date().toDateString()
    ? formatTime(value)
    : formatDateTime(value);
}
