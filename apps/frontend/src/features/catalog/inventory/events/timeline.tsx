import { useState } from 'react';
import type { NetworkEventEntry } from '@homora/contracts';
import type { Incident } from '@homora/shared';
import { useOpenerFocus } from '@/hooks/use-opener-focus';
import { t } from '@/i18n';
import { IncidentTimelineDialog } from '@/features/monitoring/incidents/index';
import { IncidentInvestigationDialog } from '@/features/monitoring/investigation/index';
import { ChangeEntry } from './change-entry';
import { GapEntry } from './gap-entry';
import { IncidentEntry, MeasurementEntry } from './monitoring-entries';

export function Timeline({
  entries,
  onChanged,
}: {
  entries: readonly NetworkEventEntry[];
  /** An update was written to an incident, which may have closed it. */
  onChanged: () => void;
}) {
  const [updating, setUpdating] = useState<Incident | null>(null);
  const [investigating, setInvestigating] = useState<number | null>(null);
  // The list keeps polling: the open incident follows what it reads.
  const current =
    entries.flatMap((entry) =>
      entry.type === 'incident' && entry.incident.id === updating?.id ? [entry.incident] : [],
    )[0] ?? updating;
  const restoreUpdatesFocus = useOpenerFocus(updating !== null);
  const restoreInvestigationFocus = useOpenerFocus(investigating !== null);
  return (
    <>
      <ol aria-label={t('netevents.list')} className="flex flex-col">
        {entries.map((entry) => {
          if (entry.type === 'change') return <ChangeEntry key={entry.id} entry={entry} />;
          if (entry.type === 'gap') return <GapEntry key={entry.id} entry={entry} />;
          if (entry.type === 'measurement')
            return <MeasurementEntry key={entry.id} entry={entry} />;
          return (
            <IncidentEntry
              key={entry.id}
              entry={entry}
              onUpdates={setUpdating}
              onInvestigate={setInvestigating}
            />
          );
        })}
      </ol>
      <IncidentTimelineDialog
        serviceId={current?.serviceId ?? 0}
        incident={current}
        onClose={() => setUpdating(null)}
        onCloseAutoFocus={restoreUpdatesFocus}
        onChanged={onChanged}
      />
      <IncidentInvestigationDialog
        incidentId={investigating}
        onClose={() => setInvestigating(null)}
        onCloseAutoFocus={restoreInvestigationFocus}
      />
    </>
  );
}
