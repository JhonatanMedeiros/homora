import { formatDuration } from '@/lib/failure-text';
import { t } from '@/i18n';
import type { Alert } from './data/index';
import type { Recovery } from './scheduling/index';

export const alertName = (alert: Alert) => alert.name ?? t('tv.incidents.unnamed');

export const alertKind = (alert: Alert) => {
  if (alert.origin === 'manual') return t('tv.alert.reported');
  return t(alert.kind === 'degraded' ? 'tv.alert.degraded' : 'tv.alert.offline');
};

/** "Down · 4 min", with the time only when monitoring dates the problem. */
export const alertLine = (alert: Alert, now: number) =>
  alert.startedAt === null
    ? alertKind(alert)
    : `${alertKind(alert)} · ${formatDuration(now - alert.startedAt)}`;

export const recoveryLine = ({ alert, durationMs }: Recovery) =>
  t('tv.alert.recovered', { name: alertName(alert), duration: formatDuration(durationMs) });
