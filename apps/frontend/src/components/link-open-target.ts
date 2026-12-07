import type { OpenTarget } from '@homora/shared';
import { t } from '@/i18n';

/** "In this tab" or "In a new tab", for the address a link opens. */
export const targetWord = (target: OpenTarget) =>
  target === 'same-tab' ? t('links.sameTab') : t('links.newTab');
