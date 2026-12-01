import type { DeviceServiceStatus } from '@homora/device-contract';

/** The services this phone last saw down, and the server that answered. */
export type Watched = { url: string; down: number[] };

export type Change = { kind: 'down' | 'up'; service: DeviceServiceStatus };

export function parseWatched(text: string | null): Watched | null {
  let stored: { url?: unknown; down?: unknown } | null;
  try {
    stored = JSON.parse(text ?? 'null') as { url?: unknown; down?: unknown } | null;
  } catch {
    return null;
  }
  const { url, down } = stored ?? {};
  return typeof url === 'string' && Array.isArray(down)
    ? { url, down: down.filter((id): id is number => typeof id === 'number') }
    : null;
}

/**
 * What happened since the last look. The first look at a server only records it. An unknown state
 * keeps what was known, and a service in maintenance is forgotten: neither is news.
 */
export function serviceChanges(
  seen: Watched | null,
  url: string,
  services: readonly DeviceServiceStatus[],
): { seen: Watched; changes: Change[] } {
  const known = seen?.url === url ? new Set(seen.down) : null;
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
  return { seen: { url, down }, changes };
}
