import { t } from '@/i18n';
import type { TvEntry } from './profile';
import type { Skipped, Slide } from './slides';

export function slideTitle(target: Slide['target']): string {
  if ('screen' in target) return t(`tv.screen.${target.screen}`);
  return target.page.name || t('tv.screen.page');
}

export const entryTitle = (entry: TvEntry) =>
  entry.kind === 'screen' ? t(`tv.screen.${entry.screen}`) : t('tv.screen.page');

export const skippedReason = ({ entry, reason }: Skipped) =>
  t('tv.skipped.entry', { screen: entryTitle(entry), reason: t(`tv.skipped.${reason}`) });
