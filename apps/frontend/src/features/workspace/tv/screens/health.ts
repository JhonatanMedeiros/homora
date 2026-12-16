import { t } from '@/i18n';
import type { TvView } from '../profiles/index';

/**
 * The one sentence about health. Nothing is called healthy while something is unknown, or when
 * the figures are old.
 */
export function headline({ counts, monitors }: TvView, stale: boolean): string {
  if (stale) return t('tv.health.stale');
  if (monitors.length === 0) return t('tv.health.none');
  const problems = counts.down + counts.degraded;
  if (problems === 1) return t('tv.health.problem');
  if (problems > 1) return t('tv.health.problems', { count: problems });
  if (counts.unknown > 0) return t('tv.health.unknown', { count: counts.unknown });
  if (counts.ok === 0) return t('tv.health.maintenance');
  return t('tv.health.ok');
}
