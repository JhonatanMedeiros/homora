import { alertControls } from '@homora/contracts';
import { useNow } from '@/hooks/use-now';
import { useApiQuery } from '@/lib/server-state';
import { SilenceRow } from './silence-row';
import { useSilenceReferences } from './use-silence-references';
import { useHistoryCursor } from './use-history-cursor';
import { HistoryFrame } from './history-frame';

export function SilenceList() {
  const now = useNow();
  const cursor = useHistoryCursor();
  const query = useApiQuery(alertControls.silenceHistory, {
    query: { limit: 20, before: cursor.before },
  });
  const references = useSilenceReferences();
  return (
    <HistoryFrame
      cursor={cursor}
      pending={query.isPending}
      error={query.isError}
      retry={() => void query.refetch()}
      next={query.data?.nextBefore ?? null}
      empty="alertCenter.silence.empty"
    >
      {(query.data?.items ?? []).map((entry) => (
        <SilenceRow
          key={entry.id}
          entry={entry}
          now={now}
          monitors={references.monitors}
          groups={references.groups}
        />
      ))}
    </HistoryFrame>
  );
}
