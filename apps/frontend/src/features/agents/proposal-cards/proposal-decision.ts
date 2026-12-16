import type { Risk } from './proposal-risk';
import { formatDate, type Proposal } from '../identities/index';
import { t } from '@/i18n/index';

/** The remaining validity of a pending proposal, or its date once it is decided. */
export function validity(proposal: Proposal, now: number | undefined, pending: boolean) {
  if (!pending) return formatDate(proposal.expiresAt);
  if (now === undefined) return t('proposal.expiresAt', { date: formatDate(proposal.expiresAt) });
  const seconds = Math.max(0, Math.ceil((proposal.expiresAt - now) / 1000));
  return seconds < 60
    ? t('proposal.expiresSeconds', { count: seconds })
    : t('proposal.expiresMinutes', { count: Math.ceil(seconds / 60) });
}

/** The footer of a detail: sticks to the bottom of the screen so the decision is always in reach. */
export const DETAIL_FOOTER_CLASS =
  'sticky bottom-[calc(6rem+env(safe-area-inset-bottom))] z-10 flex flex-wrap items-center justify-end gap-2 rounded-b-xl border-t bg-card px-4 py-3 md:bottom-0 lg:px-6';

/** Confirmation texts for a risky approval: removing is not the same as widening access. */
export function confirmCopy(risk: Risk, name: string) {
  if (risk === 'public')
    return {
      title: t('proposal.confirmPublicTitle'),
      description: t('proposal.confirmPublicBody', { name }),
    };
  return risk === 'access'
    ? {
        title: t('proposal.confirmAccessTitle'),
        description: t('proposal.confirmAccessBody', { name }),
      }
    : { title: t('proposal.confirmTitle'), description: t('proposal.confirmBody', { name }) };
}
