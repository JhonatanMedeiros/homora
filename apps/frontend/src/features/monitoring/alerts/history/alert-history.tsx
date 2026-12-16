import { alertDecisions, alertDelivery, alertFollowUps, alertGroups } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { DecisionRow } from './decision-row';
import { DeliveryRow } from './delivery-row';
import { FollowUpRow } from './follow-up-row';
import { GroupRow } from '../group-row';
import { HistoryFrame } from './history-frame';
import { useHistoryCursor } from './use-history-cursor';

export function DeliveryHistory() {
  const cursor = useHistoryCursor();
  const query = useApiQuery(alertDelivery.list, { query: { limit: 20, before: cursor.before } });
  const retention = useApiQuery(alertDelivery.retention);
  return (
    <div className="flex flex-col gap-3">
      {retention.data && (
        <p className="text-sm text-muted-foreground">
          {t('alertCenter.retention', {
            days: Math.floor(retention.data.maxAgeMs / 86400000),
            count: retention.data.maxEntries,
            removed: retention.data.removed,
          })}
        </p>
      )}
      <HistoryFrame
        cursor={cursor}
        pending={query.isPending}
        error={query.isError}
        retry={() => void query.refetch()}
        next={query.data?.nextBefore ?? null}
        empty="alertCenter.noDeliveries"
      >
        {(query.data?.items ?? []).map((entry) => (
          <DeliveryRow key={entry.id} entry={entry} />
        ))}
      </HistoryFrame>
    </div>
  );
}

export function DecisionHistory() {
  const cursor = useHistoryCursor();
  const query = useApiQuery(alertDecisions.list, { query: { limit: 20, before: cursor.before } });
  return (
    <HistoryFrame
      cursor={cursor}
      pending={query.isPending}
      error={query.isError}
      retry={() => void query.refetch()}
      next={query.data?.nextBefore ?? null}
      empty="alertCenter.noDecisions"
    >
      {(query.data?.items ?? []).map((entry) => (
        <DecisionRow key={entry.id} entry={entry} />
      ))}
    </HistoryFrame>
  );
}

export function GroupHistory() {
  const cursor = useHistoryCursor();
  const query = useApiQuery(alertGroups.list, { query: { limit: 20, before: cursor.before } });
  return (
    <HistoryFrame
      cursor={cursor}
      pending={query.isPending}
      error={query.isError}
      retry={() => void query.refetch()}
      next={query.data?.nextBefore ?? null}
      empty="alertCenter.noGroups"
    >
      {(query.data?.items ?? []).map((entry) => (
        <GroupRow key={entry.id} entry={entry} />
      ))}
    </HistoryFrame>
  );
}

export function FollowUpHistory() {
  const cursor = useHistoryCursor();
  const query = useApiQuery(alertFollowUps.list, { query: { limit: 20, before: cursor.before } });
  return (
    <HistoryFrame
      cursor={cursor}
      pending={query.isPending}
      error={query.isError}
      retry={() => void query.refetch()}
      next={query.data?.nextBefore ?? null}
      empty="alertCenter.noFollowUps"
    >
      {(query.data?.items ?? []).map((entry) => (
        <FollowUpRow key={entry.id} entry={entry} />
      ))}
    </HistoryFrame>
  );
}
