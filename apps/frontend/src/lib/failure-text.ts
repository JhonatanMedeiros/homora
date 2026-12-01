import { monitoringReasonKey } from '@homora/widgets';
import { splitDurationMs } from '@homora/utils';
import { t, tOr } from '@/i18n';

/** "7 min", "1 h 12 min", "3 d 4 h": two units at most, minutes as the floor. */
export function formatDuration(ms: number): string {
  const { days, hours, minutes } = splitDurationMs(ms);
  if (days === 0 && hours === 0 && minutes === 0) return t('duration.lessThanMinute');
  const parts: string[] = [];
  if (days) parts.push(t('duration.d', { n: days }));
  if (hours && (days === 0 || parts.length < 2)) parts.push(t('duration.h', { n: hours }));
  if (minutes && days === 0) parts.push(t('duration.min', { n: minutes }));
  return parts.join(' ');
}

/** The monitor's own failure vocabulary as a short phrase; never anything from a response body. */
export function reasonText(reason: string | undefined, httpStatus?: number | null): string {
  return tOr(monitoringReasonKey(reason, httpStatus), '', { code: httpStatus ?? 0 });
}
