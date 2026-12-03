import { useEffect, useState } from 'react';
import {
  INCIDENT_PHASES,
  type Incident,
  type IncidentPhase,
  type IncidentUpdate,
} from '@homora/shared';
import { t } from '@/i18n';
import { requestJson } from '@/lib/api';
import { listOf, objectOf } from '@/lib/response';

/** What the form sends; the server trims the message and checks it again. */
export type UpdateDraft = { phase: IncidentPhase; message: string; isPublic: boolean };

export const REPORT_PHASES = INCIDENT_PHASES.filter((phase) => phase !== 'resolved');

const isPhase = (value: unknown): value is IncidentPhase =>
  typeof value === 'string' && (INCIDENT_PHASES as readonly string[]).includes(value);
const readUpdate = (value: unknown): IncidentUpdate => {
  const update = objectOf<IncidentUpdate>({
    id: 'number',
    incidentId: 'number',
    message: 'string',
    isPublic: 'boolean',
    createdAt: 'number',
    deletable: 'boolean',
    author: 'object',
  })(value);
  if (!isPhase(update.phase)) throw new TypeError('Unexpected response shape');
  return update;
};
const readWrite = (value: unknown) => {
  const body = objectOf<{ incident: Incident; update: unknown }>({
    incident: 'object',
    update: 'object',
  })(value);
  return { incident: body.incident, update: readUpdate(body.update) };
};

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});
const base = (serviceId: number, incidentId: number) =>
  `/api/services/${serviceId}/incidents/${incidentId}/updates`;

export async function reportIncident(serviceId: number, draft: UpdateDraft) {
  return readWrite(
    await requestJson(
      `/api/services/${serviceId}/incidents`,
      t('incident.report.error'),
      json('POST', draft),
    ),
  );
}
export async function addUpdate(serviceId: number, incidentId: number, draft: UpdateDraft) {
  return readWrite(
    await requestJson(
      base(serviceId, incidentId),
      t('incident.updates.addError'),
      json('POST', draft),
    ),
  );
}
export async function editUpdate(
  serviceId: number,
  incidentId: number,
  updateId: number,
  change: { message?: string; isPublic?: boolean },
) {
  return readUpdate(
    await requestJson(
      `${base(serviceId, incidentId)}/${updateId}`,
      t('incident.updates.addError'),
      json('PATCH', change),
    ),
  );
}
export async function deleteUpdate(serviceId: number, incidentId: number, updateId: number) {
  await requestJson(`${base(serviceId, incidentId)}/${updateId}`, t('incident.updates.addError'), {
    method: 'DELETE',
  });
}

const readUpdates = (body: unknown) => ({
  updates: listOf(readUpdate)(objectOf<{ updates: unknown }>({ updates: 'array' })(body).updates),
});
const readIncidents = (body: unknown) => ({
  incidents: objectOf<{ incidents: Incident[] }>({ incidents: 'array' })(body).incidents,
  readAt: Date.now(),
});

/** The updates of one incident, oldest first; `version` reloads them after a change. */
export function useIncidentUpdates(serviceId: number, incidentId: number, version: number) {
  return useLoaded(base(serviceId, incidentId), version, 'incident.updates.error', readUpdates);
}

/** The latest incidents of a monitor, with when they were read, for open durations. */
export function useMonitorIncidents(monitorId: number, limit: number, version: number) {
  const url = `/api/services/${monitorId}/incidents?limit=${limit}`;
  return useLoaded(url, version, 'incidents.error', readIncidents);
}

/**
 * Reads `url` again whenever `version` changes, keeping the previous answer on screen while a
 * reload is under way.
 */
function useLoaded<T extends object>(
  url: string,
  version: number,
  failure: Parameters<typeof t>[0],
  read: (body: unknown) => T,
) {
  const [state, setState] = useState<{ version: number; result: T | { failed: true } }>();
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const result = read(await requestJson(url, t(failure)));
        if (active) setState({ version, result });
      } catch {
        if (active) setState({ version, result: { failed: true } });
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [url, version, failure, read]);
  return state?.result;
}

/** Who wrote an update, as the timeline shows it. */
export function authorLabel(update: IncidentUpdate) {
  const name = update.author.name ?? t('incident.updates.unknownAuthor');
  return update.author.kind === 'agent'
    ? t('incident.updates.byAgent', { name })
    : t('incident.updates.byUser', { name });
}
