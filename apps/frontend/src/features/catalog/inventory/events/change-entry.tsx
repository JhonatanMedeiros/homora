import { Link } from 'react-router';
import type { NetworkEventEntry } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { formatShortDateTime, t } from '@/i18n';
import { devicePath } from '../devices/index';
import { EntryRow } from './entry-row';

type Change = Extract<NetworkEventEntry, { type: 'change' }>;

function titleOf(entry: Change): string {
  const from = entry.fromAccessPoint ?? '';
  const to = entry.toAccessPoint ?? '';
  const name = entry.client ? (entry.client.name ?? t('netevents.unnamed')) : to;
  switch (entry.kind) {
    case 'connected':
      return t('netevents.connected', { name });
    case 'left':
      return t('netevents.left', { name });
    case 'intermittent':
      return t(entry.present ? 'netevents.intermittentConnected' : 'netevents.intermittentGone', {
        name,
      });
    case 'roamed':
      return t(entry.changes > 1 ? 'netevents.roamedRepeatedly' : 'netevents.roamed', {
        name,
        from,
        to,
      });
    case 'ap-offline':
      return t('netevents.apOffline', { name });
    case 'ap-online':
      return t('netevents.apOnline', { name });
    case 'ap-intermittent':
      return t(entry.present ? 'netevents.apIntermittentUp' : 'netevents.apIntermittentDown', {
        name,
      });
  }
}

const categoryOf = ({ kind }: Change) => {
  if (kind === 'roamed') return 'access-point';
  return kind.startsWith('ap-') ? 'connectivity' : 'presence';
};

function toneOf({ kind, present }: Change) {
  if (kind === 'ap-offline') return 'down';
  if (kind === 'roamed') return 'moved';
  return present ? 'up' : 'quiet';
}

export function ChangeEntry({ entry, hour }: { entry: Change; hour?: string }) {
  const uid = entry.client?.deviceUid;
  return (
    <EntryRow
      at={entry.lastAt}
      hour={hour}
      tone={toneOf(entry)}
      badge={t(`netevents.badge.${categoryOf(entry)}`)}
      variant={entry.kind === 'ap-offline' ? 'destructive' : 'secondary'}
      title={titleOf(entry)}
      details={[
        entry.changes > 1
          ? t('netevents.changes', {
              count: entry.changes,
              time: formatShortDateTime(entry.at),
            })
          : t('netevents.between', {
              since: formatShortDateTime(entry.since),
              at: formatShortDateTime(entry.at),
            }),
      ]}
      origin={t('netevents.source', { source: entry.source.name })}
    >
      {uid ? (
        <Button asChild variant="link" className="h-auto self-start p-0 pointer-coarse:h-11">
          <Link to={devicePath(uid)}>{t('netevents.openDevice')}</Link>
        </Button>
      ) : null}
    </EntryRow>
  );
}
