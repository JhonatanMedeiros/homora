import { useEffect, useRef, useState } from 'react';
import { INCIDENT_PHASES, type IncidentPhase, type IncidentUpdate } from '@homora/shared';
import { incidents } from '@homora/contracts';
import { t } from '@/i18n';
import { api, explained } from '@/lib/api-client';

/** What the form sends; the server trims the message and checks it again. */
export type UpdateDraft = { phase: IncidentPhase; message: string; isPublic: boolean };

export const REPORT_PHASES = INCIDENT_PHASES.filter((phase) => phase !== 'resolved');

export function reportIncident(serviceId: number, draft: UpdateDraft) {
  const { phase } = draft;
  // The form offers only REPORT_PHASES: an incident cannot be opened already resolved.
  if (phase === 'resolved') throw new Error(t('incident.report.error'));
  return explained(
    api.request(incidents.report, { params: { id: serviceId }, body: { ...draft, phase } }),
    t('incident.report.error'),
  );
}
export function addUpdate(serviceId: number, incidentId: number, draft: UpdateDraft) {
  return explained(
    api.request(incidents.addUpdate, { params: { id: serviceId, incidentId }, body: draft }),
    t('incident.updates.addError'),
  );
}
export function editUpdate(
  serviceId: number,
  incidentId: number,
  updateId: number,
  change: { message?: string; isPublic?: boolean },
) {
  return explained(
    api.request(incidents.editUpdate, {
      params: { id: serviceId, incidentId, updateId },
      body: change,
    }),
    t('incident.updates.addError'),
  );
}
export async function deleteUpdate(serviceId: number, incidentId: number, updateId: number) {
  await explained(
    api.request(incidents.removeUpdate, { params: { id: serviceId, incidentId, updateId } }),
    t('incident.updates.addError'),
  );
}

/** The updates of one incident, oldest first; `version` reloads them after a change. */
export function useIncidentUpdates(serviceId: number, incidentId: number, version: number) {
  const key = `${serviceId}/${incidentId}`;
  return useLoaded(key, version, () =>
    api.request(incidents.updates, { params: { id: serviceId, incidentId } }),
  );
}

/** The latest incidents of a monitor, with when they were read, for open durations. */
export function useMonitorIncidents(monitorId: number, limit: number, version: number) {
  const key = `${monitorId}?${limit}`;
  return useLoaded(key, version, async () => ({
    incidents: (
      await api.request(incidents.list, { params: { id: String(monitorId) }, query: { limit } })
    ).incidents,
    readAt: Date.now(),
  }));
}

/**
 * Reads again whenever `key` or `version` changes, keeping the previous answer on screen while a
 * reload is under way.
 */
function useLoaded<T extends object>(key: string, version: number, read: () => Promise<T>) {
  const [state, setState] = useState<{ version: number; result: T | { failed: true } }>();
  const latest = useRef(read);
  const requestedKey = useRef(key);
  useEffect(() => {
    latest.current = read;
  });
  useEffect(() => {
    const generation = key;
    requestedKey.current = generation;
    let active = true;
    const isCurrent = () => active && Object.is(requestedKey.current, generation);
    latest
      .current()
      .then((result) => {
        if (isCurrent()) setState({ version, result });
        return null;
      })
      .catch(() => {
        if (isCurrent()) setState({ version, result: { failed: true } });
      });
    return () => {
      active = false;
    };
  }, [key, version]);
  return state?.result;
}

/** Who wrote an update, as the timeline shows it. */
export function authorLabel(update: IncidentUpdate) {
  const name = update.author.name ?? t('incident.updates.unknownAuthor');
  return update.author.kind === 'agent'
    ? t('incident.updates.byAgent', { name })
    : t('incident.updates.byUser', { name });
}
