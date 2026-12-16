import { t } from '@/i18n/index';
import { formatCycle } from '../playback/index';
import type { TvEntry } from '../profiles/index';
import type { Skipped, Slide } from './slides';

export function slideTitle(target: Slide['target']): string {
  if ('screen' in target) return t(`tv.screen.${target.screen}`);
  return target.page.name || t('tv.screen.page');
}

export const entryTitle = (entry: TvEntry) =>
  entry.kind === 'screen' ? t(`tv.screen.${entry.screen}`) : t('tv.screen.page');

export const skippedReason = ({ entry, reason }: Skipped) =>
  t('tv.skipped.entry', { screen: entryTitle(entry), reason: t(`tv.skipped.${reason}`) });

type Where = {
  slide: Slide | null;
  index: number;
  page: number;
  pages: number;
  rotates: boolean;
  cycle: number;
};

/** "Services · 2/4 · Page 1/3 · cycle 2:10" */
export function positionText(where: Where, count: number): string | null {
  if (!where.slide) return null;
  return [
    slideTitle(where.slide.target),
    `${where.index + 1}/${count}`,
    where.pages > 1 && t('tv.page', { page: where.page + 1, pages: where.pages }),
    where.rotates && t('tv.cycle', { time: formatCycle(where.cycle) }),
  ]
    .filter(Boolean)
    .join(' · ');
}
