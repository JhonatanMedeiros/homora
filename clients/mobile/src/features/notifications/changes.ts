import type { DeviceServiceStatus } from '@homora/device-contract';

/** The services this phone last saw down, and the pairing that answered. */
export type Watched = { pairing: string; down: number[] };

export type Change = { kind: 'down' | 'up'; service: DeviceServiceStatus };

export function parseWatched(text: string | null): Watched | null {
  let stored: { pairing?: unknown; down?: unknown } | null;
  try {
    stored = JSON.parse(text ?? 'null') as { pairing?: unknown; down?: unknown } | null;
  } catch {
    return null;
  }
  const { pairing, down } = stored ?? {};
  return typeof pairing === 'string' && Array.isArray(down)
    ? { pairing, down: down.filter((id): id is number => typeof id === 'number') }
    : null;
}

/** Versions before pairing ids filed what they saw under the address. Null without such a record. */
export function rekeyWatched(text: string | null, url: string, pairing: string): string | null {
  try {
    const stored = JSON.parse(text ?? 'null') as { url?: unknown; down?: unknown } | null;
    return stored?.url === url ? JSON.stringify({ pairing, down: stored.down }) : null;
  } catch {
    return null;
  }
}

/**
 * What happened since the last look. The first look at a pairing only records it. An unknown state
 * keeps what was known, and a service in maintenance is forgotten: neither is news.
 */
export function serviceChanges(
  seen: Watched | null,
  pairing: string,
  services: readonly DeviceServiceStatus[],
): { seen: Watched; changes: Change[] } {
  const known = seen?.pairing === pairing ? new Set(seen.down) : null;
  const down: number[] = [];
  const changes: Change[] = [];
  for (const service of services) {
    if (service.maintenance) continue;
    const wasDown = known?.has(service.id) ?? false;
    if (service.status === 'unavailable') {
      down.push(service.id);
      if (known && !wasDown) changes.push({ kind: 'down', service });
    } else if (service.status === 'unknown') {
      if (wasDown) down.push(service.id);
    } else if (wasDown) {
      changes.push({ kind: 'up', service });
    }
  }
  return { seen: { pairing, down }, changes };
}
