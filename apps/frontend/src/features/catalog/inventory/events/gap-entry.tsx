import type { NetworkEventEntry } from '@homora/contracts';
import { formatShortDateTime, t } from '@/i18n';
import { EntryRow } from './entry-row';

type Gap = Extract<NetworkEventEntry, { type: 'gap' }>;

function titleOf({ kind, at, until }: Gap) {
  const from = formatShortDateTime(at);
  if (kind === 'unread')
    return until === null
      ? t('netevents.gapOpen', { from })
      : t('netevents.gapClosed', { from, until: formatShortDateTime(until) });
  if (until === null) return t('netevents.incompleteOpen', { from });
  return until === at
    ? t('netevents.incompleteAt', { from })
    : t('netevents.incompleteClosed', { from, until: formatShortDateTime(until) });
}

/** A stretch of time nothing can be said about, in its place among what was seen. */
export function GapEntry({ entry, hour }: { entry: Gap; hour?: string }) {
  const unread = entry.kind === 'unread';
  return (
    <EntryRow
      // A closed gap sits where it ended; an open one, on top, is dated by when it began.
      at={entry.until ?? entry.at}
      hour={hour}
      tone="unknown"
      badge={t(unread ? 'netevents.badge.gap' : 'netevents.badge.incomplete')}
      variant="outline"
      title={titleOf(entry)}
      details={[
        t(unread ? 'netevents.gapHint' : 'netevents.incompleteHint'),
        entry.failure
          ? t('netevents.gapReason', {
              reason: t(`netdev.collection.failure.${entry.failure}`),
            })
          : null,
        entry.stretches > 1 ? t('netevents.gapRepeated', { count: entry.stretches }) : null,
      ]}
      origin={t('netevents.source', { source: entry.source.name })}
    />
  );
}
