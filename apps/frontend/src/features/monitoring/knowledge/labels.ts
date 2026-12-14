import type { KnowledgeAuthor, Resolution } from '@homora/contracts';
import { formatShortDateTime, t } from '@/i18n';
import { formatDuration, reasonText } from '@/lib/failure-text';

export function authorName(author: KnowledgeAuthor) {
  if (author.kind === 'agent')
    return author.name
      ? t('knowledge.author.agent', { name: author.name })
      : t('knowledge.author.unknownAgent');
  return author.name ?? t('knowledge.author.unknownUser');
}

export const failureText = (item: Pick<Resolution, 'reason' | 'httpStatus'>) =>
  reasonText(item.reason, item.httpStatus);

export const durationText = (item: { startedAt: number; endedAt: number }) =>
  formatDuration(item.endedAt - item.startedAt);

/** One line that names a record in a list. */
export const recordLine = (item: Pick<Resolution, 'startedAt' | 'reason' | 'httpStatus'>) =>
  `${formatShortDateTime(item.startedAt)} · ${failureText(item)}`;
