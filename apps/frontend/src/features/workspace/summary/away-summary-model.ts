import type { Incident, Maintenance } from '@homora/shared';

export const AWAY_STORAGE_KEY = 'homora-last-visit';
/** Only greet someone back after at least one hour away. */
export const AWAY_MIN_MS = 60 * 60 * 1000;

export type AwayItemKind = 'incidents' | 'maintenance' | 'proposals';

export type AwayItem = {
  kind: AwayItemKind;
  count: number;
  /** Number of active maintenance windows right now (only set for `maintenance`). */
  activeCount?: number;
  target: '/manage/alerts' | '/maintenance' | '/manage/agents';
};

export type AwaySummaryData = {
  since: number;
  elapsedMs: number;
  items: AwayItem[];
};

export function readLastVisit(
  storage: Pick<Storage, 'getItem'> | null = safeStorage(),
): number | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(AWAY_STORAGE_KEY);
    if (!raw) return null;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function writeLastVisit(
  timestamp: number,
  storage: Pick<Storage, 'setItem'> | null = safeStorage(),
) {
  if (!storage) return;
  try {
    storage.setItem(AWAY_STORAGE_KEY, String(Math.floor(timestamp)));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Summarizes real changes since `since` from data already loaded on Home.
 * Returns null when the person was not away long enough or nothing needs attention.
 */
export function buildAwaySummary({
  since,
  now,
  openIncidents,
  maintenanceWindows,
  pendingProposals,
}: {
  since: number | null;
  now: number;
  openIncidents: Record<number, Incident> | undefined;
  maintenanceWindows: Maintenance[];
  pendingProposals: number;
}): AwaySummaryData | null {
  if (since === null) return null;
  const elapsedMs = now - since;
  if (elapsedMs < AWAY_MIN_MS) return null;

  const items: AwayItem[] = [];

  const incidents = Object.values(openIncidents ?? {});
  const newOrOpenIncidents = incidents.filter((incident) => incident.startedAt >= since).length;
  const incidentCount = newOrOpenIncidents > 0 ? newOrOpenIncidents : incidents.length;
  if (incidentCount > 0) {
    items.push({ kind: 'incidents', count: incidentCount, target: '/manage/alerts' });
  }

  const activeMaint = maintenanceWindows.filter(
    (window) => window.startsAt <= now && window.endsAt > now,
  ).length;
  const endedWhileAway = maintenanceWindows.filter(
    (window) => window.endsAt > since && window.endsAt <= now,
  ).length;
  const maintTotal = activeMaint + endedWhileAway;
  if (maintTotal > 0) {
    items.push({
      kind: 'maintenance',
      count: maintTotal,
      activeCount: activeMaint,
      target: '/maintenance',
    });
  }

  if (pendingProposals > 0) {
    items.push({ kind: 'proposals', count: pendingProposals, target: '/manage/agents' });
  }

  if (items.length === 0) return null;
  return { since, elapsedMs, items };
}
