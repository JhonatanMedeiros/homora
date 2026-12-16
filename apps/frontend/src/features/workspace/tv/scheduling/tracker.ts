import { eligibleAlerts, fateOf, openAlerts, type Alert } from '../data/index';
import type { TvView } from '../profiles/index';
import type { TvIncidentSettings } from '../profiles/index';

/** How long a recovery stays on screen. */
export const RECOVERY_MS = 20_000;

export type Recovery = { alert: Alert; at: number; durationMs: number };

export type Tracker = {
  /** What was already wrong when the presentation began: shown, never announced. */
  baseline: ReadonlySet<string>;
  /** Alerts that have been on screen and are not over. */
  known: ReadonlyMap<string, Alert>;
  /** When each open key was first seen here. */
  since: ReadonlyMap<string, number>;
  active: Alert[];
  recoveries: Recovery[];
};

export type Observation = { tracker: Tracker; started: Alert[]; recovered: Recovery[] };

/**
 * Takes in one fresh reading. Call it only with figures just read from the server: old ones can
 * neither start nor end anything. Alerts are told apart by key, so reading the same incident again,
 * or after a reconnect, announces nothing.
 */
export function observe(
  previous: Tracker | null,
  view: TvView,
  settings: TvIncidentSettings,
  now: number,
): Observation {
  const open = openAlerts(view);
  const since = new Map(open.map((alert) => [alert.key, previous?.since.get(alert.key) ?? now]));
  const baseline = previous?.baseline ?? new Set(open.map((alert) => alert.key));
  const active = eligibleAlerts(view, settings, now, since);

  const known = new Map(previous?.known);
  const recovered: Recovery[] = [];
  for (const [key, alert] of known) {
    const fate = fateOf(alert, view);
    if (fate === 'open') continue;
    known.delete(key);
    if (fate === 'recovered') {
      const startedAt = alert.startedAt ?? previous!.since.get(key) ?? now;
      recovered.push({ alert, at: now, durationMs: Math.max(0, now - startedAt) });
    }
  }
  const started = active.filter((alert) => !known.has(alert.key) && !baseline.has(alert.key));
  for (const alert of active) known.set(alert.key, alert);

  return {
    tracker: {
      baseline: new Set([...baseline].filter((key) => since.has(key))),
      known,
      since,
      active,
      recoveries: [
        ...(previous?.recoveries.filter((item) => now - item.at < RECOVERY_MS) ?? []),
        ...recovered,
      ],
    },
    started,
    recovered,
  };
}
