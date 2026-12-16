import { t } from '@/i18n/index';
import type { TvEntry } from './profiles/index';
import type { Skipped } from './slides/index';

export const entryTitle = (entry: TvEntry) =>
  entry.kind === 'screen' ? t(`tv.screen.${entry.screen}`) : t('tv.screen.page');

export const skippedReason = ({ entry, reason }: Skipped) =>
  t('tv.skipped.entry', { screen: entryTitle(entry), reason: t(`tv.skipped.${reason}`) });
