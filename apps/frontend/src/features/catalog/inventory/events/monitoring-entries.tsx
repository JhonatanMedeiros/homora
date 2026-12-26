/** What Homora's own monitoring recorded, shown where it happened on the same timeline. */
import { Link } from 'react-router';
import type { NetworkEventEntry } from '@homora/contracts';
import type { Incident } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { formatShortDateTime, t } from '@/i18n';
import { reasonText } from '@/lib/failure-text';
import { IncidentCause } from '@/features/monitoring/impact/index';
import { IncidentActions, IncidentStateBadges } from '@/features/monitoring/incidents/index';
import { EntryRow } from './entry-row';

type Recorded = Extract<NetworkEventEntry, { type: 'incident' }>;
type Measurement = Extract<NetworkEventEntry, { type: 'measurement' }>;

const targetOf = ({ hasService, isHeartbeat, incident }: Recorded) => {
  if (hasService)
    return { to: `/services/${incident.serviceId}`, label: t('netevents.openService') };
  return isHeartbeat
    ? { to: '/manage/heartbeats', label: t('netevents.openHeartbeats') }
    : { to: '/manage/probes', label: t('netevents.openProbes') };
};

export function IncidentEntry({
  entry,
  hour,
  causeAtOnce,
  onUpdates,
  onInvestigate,
}: {
  entry: Recorded;
  hour?: string;
  /** Read the likely cause without being asked. */
  causeAtOnce: boolean;
  onUpdates: (incident: Incident) => void;
  onInvestigate: (incidentId: number) => void;
}) {
  const { incident, name } = entry;
  const open = incident.endedAt === null;
  const target = targetOf(entry);
  return (
    <EntryRow
      at={entry.at}
      hour={hour}
      tone={open ? 'down' : 'up'}
      badge={t('netevents.badge.incident')}
      variant={open ? 'destructive' : 'secondary'}
      title={t(open ? 'netevents.incidentOpen' : 'netevents.incidentEnded', { name })}
      details={[
        incident.endedAt === null
          ? null
          : t('netevents.incidentTimes', {
              start: formatShortDateTime(incident.startedAt),
              end: formatShortDateTime(incident.endedAt),
            }),
        reasonText(incident.reason, incident.httpStatus) || null,
      ]}
      origin={t('netevents.monitoring')}
    >
      <IncidentCause
        incidentId={incident.id}
        serviceId={incident.serviceId}
        initially={causeAtOnce}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <IncidentStateBadges incident={incident} />
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="link" className="h-auto p-0 pointer-coarse:h-11">
            <Link to={target.to} aria-label={`${target.label}: ${name}`}>
              {target.label}
            </Link>
          </Button>
          <IncidentActions
            incident={incident}
            onUpdates={() => onUpdates(incident)}
            onInvestigate={() => onInvestigate(incident.id)}
          />
        </div>
      </div>
    </EntryRow>
  );
}

export function MeasurementEntry({ entry, hour }: { entry: Measurement; hour?: string }) {
  return (
    <EntryRow
      at={entry.at}
      hour={hour}
      tone="unknown"
      badge={t('netevents.badge.connectivity')}
      variant="outline"
      title={t('netevents.measurement')}
      details={[
        entry.until === null
          ? null
          : t('netevents.incidentTimes', {
              start: formatShortDateTime(entry.at),
              end: formatShortDateTime(entry.until),
            }),
        t('netevents.measurementDetail', { failing: entry.failing, measured: entry.measured }),
        reasonText(entry.reason) || null,
      ]}
      origin={t(entry.remote ? 'netevents.agent' : 'netevents.monitoring')}
    />
  );
}
