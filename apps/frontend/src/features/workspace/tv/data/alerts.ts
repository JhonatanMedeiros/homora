import { withinDaily } from '../scheduling/index';
import { matches, type TvIncident, type TvMonitor, type TvView } from '../profiles/index';
import type { TvIncidentSettings } from '../profiles/index';

/** Something worth announcing, taken from facts monitoring already has. */
export type Alert = {
  /** The same across refreshes and reconnects: the incident, or the slow service. */
  key: string;
  kind: 'offline' | 'degraded';
  monitorId: number;
  /** Null when the profile shows no names. */
  name: string | null;
  origin: 'automatic' | 'manual';
  /** Null for slowness, which monitoring does not date. */
  startedAt: number | null;
  /** Whether the monitor was among those the profile shows. */
  listed: boolean;
};

const offline = (incident: TvIncident, monitor: TvMonitor | undefined): Alert => ({
  key: `incident:${incident.id}`,
  kind: 'offline',
  monitorId: incident.monitorId,
  name: incident.name,
  origin: incident.origin,
  startedAt: incident.startedAt,
  listed: monitor !== undefined,
});

const slow = (monitor: TvMonitor): Alert => ({
  key: `degraded:${monitor.id}`,
  kind: 'degraded',
  monitorId: monitor.id,
  name: monitor.name,
  origin: 'automatic',
  startedAt: null,
  listed: true,
});

/** Everything wrong that the profile is allowed to know about, before any incident filter. */
export function openAlerts(view: TvView): Alert[] {
  const byId = new Map(view.monitors.map((monitor) => [monitor.id, monitor]));
  return [
    ...(view.incidents ?? []).map((incident) => offline(incident, byId.get(incident.monitorId))),
    ...view.monitors.filter((monitor) => monitor.state === 'degraded').map((item) => slow(item)),
  ];
}

function inScope(alert: Alert, monitor: TvMonitor | undefined, settings: TvIncidentSettings) {
  // A monitor that is not listed cannot be matched, so any narrowing leaves it out.
  if (!monitor) return settings.scope === 'all' && settings.groups.length === 0;
  const named = (ref: { id: number; name: string }) => matches(ref, monitor.id, monitor.name ?? '');
  if (settings.scope === 'favorites' && !monitor.pinned) return false;
  if (settings.scope === 'selected' && !settings.selected.some(named)) return false;
  return (
    settings.groups.length === 0 ||
    settings.groups.some((ref) => matches(ref, monitor.groupId ?? 0, monitor.group ?? ''))
  );
}

/**
 * The alerts that pass the profile's filters, the selected and favorite services first, then the
 * oldest. `since` dates what monitoring does not.
 */
export function eligibleAlerts(
  view: TvView,
  settings: TvIncidentSettings,
  now: number,
  since: ReadonlyMap<string, number>,
): Alert[] {
  if (settings.hours && !withinDaily(now, settings.hours)) return [];
  const byId = new Map(view.monitors.map((monitor) => [monitor.id, monitor]));
  const rank = (alert: Alert) => {
    const monitor = byId.get(alert.monitorId);
    if (settings.selected.some((ref) => matches(ref, alert.monitorId, alert.name ?? ''))) return 0;
    return monitor?.pinned ? 1 : 2;
  };
  return openAlerts(view)
    .filter((alert) => {
      const monitor = byId.get(alert.monitorId);
      if (!settings[alert.kind] || !settings[alert.origin]) return false;
      if (monitor?.state === 'maintenance' && !settings.duringMaintenance) return false;
      const startedAt = alert.startedAt ?? since.get(alert.key) ?? now;
      return now - startedAt >= settings.minMinutes * 60_000 && inScope(alert, monitor, settings);
    })
    .sort((a, b) => rank(a) - rank(b) || (a.startedAt ?? now) - (b.startedAt ?? now));
}

/**
 * What became of an alert that was announced. Only `recovered` is told as such: leaving for any
 * other reason says nothing about the service.
 */
export function fateOf(alert: Alert, view: TvView): 'open' | 'recovered' | 'gone' {
  const monitor = view.monitors.find((item) => item.id === alert.monitorId);
  if (alert.kind === 'offline') {
    // Incidents that cannot be read prove nothing.
    if (view.incidents === null) return 'open';
    if (view.incidents.some((item) => `incident:${item.id}` === alert.key)) return 'open';
    if (!monitor) return alert.listed ? 'gone' : 'recovered';
  }
  if (!monitor) return 'gone';
  if (alert.kind === 'degraded' && monitor.state === 'degraded') return 'open';
  if (monitor.state === 'ok') return 'recovered';
  return alert.kind === 'offline' && monitor.state === 'degraded' ? 'recovered' : 'gone';
}
