export class HeartbeatCapacity extends Error {}

const WINDOW_MS = 60_000;
const MAX_KEYS = 10_000;

/** Bounded per-instance counters. Unknown IDs consume the same budget as known ones. */
export function createHeartbeatThrottle(clock: () => number = Date.now) {
  const counters = new Map<string, { count: number; until: number }>();
  function consume(key: string, limit: number): boolean {
    const now = clock();
    let entry = counters.get(key);
    if (entry && now >= entry.until) {
      counters.delete(key);
      entry = undefined;
    }
    if (!entry) {
      if (counters.size >= MAX_KEYS) {
        for (const [name, counter] of counters) if (now >= counter.until) counters.delete(name);
        // Fail closed when too many distinct clients are active at once.
        if (counters.size >= MAX_KEYS) return false;
      }
      counters.set(key, { count: 1, until: now + WINDOW_MS });
      return true;
    }
    if (entry.count >= limit) return false;
    entry.count++;
    return true;
  }
  return {
    ip: (ip: string) => consume(`ip:${ip}`, 300),
    id: (id: number) => consume(`id:${id}`, 120),
  };
}
