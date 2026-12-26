import { formatDateTime, t } from '@/i18n';

/** Speed Test Tracker writes some times without a zone; its default zone is UTC. */
const ZONELESS = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/u;

/** The text of the test time; an unreadable or missing one is never replaced by the read time. */
export function testedAt(data: unknown) {
  // Only an answer that carries the field is a test result.
  if (!data || typeof data !== 'object' || !('testedAt' in data)) return null;
  const value = data.testedAt;
  const at =
    typeof value === 'string'
      ? Date.parse(ZONELESS.test(value) ? `${value.replace(' ', 'T')}Z` : value)
      : Number.NaN;
  return Number.isNaN(at)
    ? t('network.speed.testedAtUnknown')
    : t('network.speed.testedAt', { time: formatDateTime(at) });
}
