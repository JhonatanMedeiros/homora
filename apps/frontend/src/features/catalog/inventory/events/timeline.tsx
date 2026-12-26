import { useState } from 'react';
import type { NetworkEventEntry, NetworkEvents } from '@homora/contracts';
import type { Incident } from '@homora/shared';
import { useOpenerFocus } from '@/hooks/use-opener-focus';
import { dates, t } from '@/i18n';
import { IncidentTimelineDialog } from '@/features/monitoring/incidents/index';
import { IncidentInvestigationDialog } from '@/features/monitoring/investigation/index';
import { ChangeEntry } from './change-entry';
import { timeOf } from './entry-time';
import { GapEntry } from './gap-entry';
import { IncidentEntry, MeasurementEntry } from './monitoring-entries';

/** Incidents whose likely cause is read without being asked; the rest are asked for one by one. */
const CAUSES_AT_ONCE = 5;

/** The hour an entry falls in, written as a time: a bare "12" does not read as one. */
const hourOf = (entry: NetworkEventEntry) => {
  const at = timeOf(entry);
  return dates().format(at - dates().parts(at).minute * 60_000, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export function Timeline({
  entries,
  devices,
  onChanged,
}: {
  entries: readonly NetworkEventEntry[];
  devices: NetworkEvents['devices'];
  /** An update was written to an incident, which may have closed it. */
  onChanged: () => void;
}) {
  const [updating, setUpdating] = useState<Incident | null>(null);
  const [investigating, setInvestigating] = useState<number | null>(null);
  const incidents = entries.flatMap((entry) => (entry.type === 'incident' ? [entry.id] : []));
  // The list keeps polling: the open incident follows what it reads.
  const current =
    entries.flatMap((entry) =>
      entry.type === 'incident' && entry.incident.id === updating?.id ? [entry.incident] : [],
    )[0] ?? updating;
  const restoreUpdatesFocus = useOpenerFocus(updating !== null);
  const restoreInvestigationFocus = useOpenerFocus(investigating !== null);
  return (
    <>
      <ol aria-label={t('netevents.list')} className="m-0 flex list-none flex-col p-0">
        {entries.map((entry, index) => {
          const before = entries[index - 1];
          const own = hourOf(entry);
          const hour = before && hourOf(before) === own ? undefined : own;
          if (entry.type === 'change')
            return (
              <ChangeEntry
                key={entry.id}
                entry={entry}
                hour={hour}
                device={devices.find((item) => item.uid === entry.client?.deviceUid)}
              />
            );
          if (entry.type === 'gap') return <GapEntry key={entry.id} entry={entry} hour={hour} />;
          if (entry.type === 'measurement')
            return <MeasurementEntry key={entry.id} entry={entry} hour={hour} />;
          return (
            <IncidentEntry
              key={entry.id}
              entry={entry}
              hour={hour}
              causeAtOnce={incidents.indexOf(entry.id) < CAUSES_AT_ONCE}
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
