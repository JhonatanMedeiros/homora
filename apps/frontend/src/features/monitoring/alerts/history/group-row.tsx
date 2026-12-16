import { useState } from 'react';
import { alertGroups, type AlertGroup } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { formatDateTime, t } from '@/i18n';
import { useApiQuery } from '@/lib/server-state';
import { alertEventLabel } from '../alert-labels';
import { HistoryFrame } from './history-frame';
import { useHistoryCursor } from './use-history-cursor';

function GroupMembers({ id }: { id: number }) {
  const cursor = useHistoryCursor();
  const query = useApiQuery(alertGroups.members, {
    params: { id },
    query: { limit: 20, before: cursor.before },
  });
  return (
    <HistoryFrame
      cursor={cursor}
      pending={query.isPending}
      error={query.isError}
      retry={() => void query.refetch()}
      next={query.data?.nextBefore ?? null}
      empty="alertCenter.noMembers"
    >
      {(query.data?.items ?? []).map((member) => (
        <li key={member.decisionId} className="px-4 py-3 text-sm text-muted-foreground">
          {alertEventLabel(member.eventType)} · {member.serviceName} · {formatDateTime(member.at)}
        </li>
      ))}
    </HistoryFrame>
  );
}

export function GroupRow({ entry }: { entry: AlertGroup }) {
  const [expanded, setExpanded] = useState(false);
  const regionId = `alert-group-members-${entry.id}`;
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium">{t('alertCenter.group', { count: entry.count })}</p>
        <Badge variant="outline">{t(`alertCenter.group.${entry.state}`)}</Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        {t('alertCenter.channel', { name: entry.channelName ?? t('alertCenter.unknownChannel') })} ·{' '}
        {t('alertCenter.created', { date: formatDateTime(entry.firstAt) })}
      </p>
      <div>
        <Button
          variant="outline"
          size="sm"
          aria-expanded={expanded}
          aria-controls={regionId}
          onClick={() => setExpanded(!expanded)}
        >
          {t(expanded ? 'alertCenter.hideMembers' : 'alertCenter.showMembers')}
        </Button>
      </div>
      <div id={regionId} hidden={!expanded}>
        {expanded && <GroupMembers id={entry.id} />}
      </div>
    </li>
  );
}
