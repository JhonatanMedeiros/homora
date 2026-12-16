import { useState } from 'react';
import { alertDecisions } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { DecisionFunnel, type DecisionOutcome } from './decision-funnel';
import { DecisionRow } from './decision-row';
import { HistoryFrame } from './history-frame';
import { useHistoryCursor } from './use-history-cursor';

export function DecisionHistory() {
  const cursor = useHistoryCursor();
  const [outcome, setOutcome] = useState<DecisionOutcome | null>(null);
  const query = useApiQuery(alertDecisions.list, { query: { limit: 20, before: cursor.before } });
  const items = query.data?.items ?? [];
  const visible = outcome === null ? items : items.filter((entry) => entry.outcome === outcome);
  return (
    <div className="flex flex-col gap-3">
      <DecisionFunnel items={items} selected={outcome} onSelect={setOutcome} />
      <HistoryFrame
        cursor={cursor}
        pending={query.isPending}
        error={query.isError}
        retry={() => void query.refetch()}
        next={query.data?.nextBefore ?? null}
        empty={outcome === null ? 'alertCenter.noDecisions' : 'alertCenter.funnel.emptyStage'}
      >
        {visible.map((entry) => (
          <DecisionRow key={entry.id} entry={entry} />
        ))}
      </HistoryFrame>
    </div>
  );
}
