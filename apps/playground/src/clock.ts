/** Fixed default epoch (2026-10-15T14:30:00Z) so fixtures and tests are deterministic. */
export const DEFAULT_PLAYGROUND_EPOCH = Date.UTC(2026, 9, 15, 14, 30, 0);

export const MINUTE_MS = 60_000;
export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;

/**
 * Controllable browser-only simulation clock. Fixtures derive all timestamps relative to `now()`
 * so tests can advance or freeze time without touching real wall-clock timers.
 */
export class SimulationClock {
  private currentMs: number;
  private readonly listeners = new Set<(now: number) => void>();

  constructor(initialMs: number = DEFAULT_PLAYGROUND_EPOCH) {
    this.currentMs = initialMs;
  }

  now(): number {
    return this.currentMs;
  }

  isoNow(): string {
    return new Date(this.currentMs).toISOString();
  }

  setNow(ms: number): void {
    this.currentMs = Math.max(0, Math.round(ms));
    for (const listener of this.listeners) listener(this.currentMs);
  }

  advance(deltaMs: number): number {
    this.setNow(this.currentMs + deltaMs);
    return this.currentMs;
  }

  minutesAgo(minutes: number): number {
    return this.currentMs - Math.round(minutes * MINUTE_MS);
  }

  hoursAgo(hours: number): number {
    return this.currentMs - Math.round(hours * HOUR_MS);
  }

  daysAgo(days: number): number {
    return this.currentMs - Math.round(days * DAY_MS);
  }

  subscribe(listener: (now: number) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
