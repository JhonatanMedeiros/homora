import { hasControlChars } from '@homora/utils';

export const FRIGATE_MAX_CAMERAS = 64;
export const FRIGATE_EVENT_PAGE = 200;
export const FRIGATE_MAX_EVENT_PAGES = 5;
const MAX_LABELS = 20;
/** Frigate itself calls a camera below this frame rate "unusable". */
const ONLINE_FPS = 0.1;

const states = ['online', 'offline', 'disabled', 'unknown'] as const;
const qualities = ['excellent', 'fair', 'poor', 'unusable'] as const;
export type CameraState = (typeof states)[number];
export type CameraQuality = (typeof qualities)[number];
export type Camera = {
  name: string;
  state: CameraState;
  fps: number | null;
  quality: CameraQuality | null;
  reconnects: number | null;
  stalls: number | null;
};
export type EventSummary = {
  total: number;
  /** True when the window holds more events than were read: the counts are a lower bound. */
  truncated: boolean;
  labels: { label: string; count: number }[];
};
export type Summary = {
  cameras: Camera[];
  counts: Record<CameraState, number>;
  events: EventSummary;
};
export type EventReading = { label: string; start: number };

export const invalidResponse = () => new Error('Invalid response from Frigate.');

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalidResponse();
  return value as Record<string, unknown>;
}

/** Names and labels come from the service: bounded, printable and never the password. */
function text(value: unknown, secret: string): string {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > 64 ||
    hasControlChars(value) ||
    value.includes(secret)
  )
    throw invalidResponse();
  return value;
}

function number(value: unknown, max = 1_000_000): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max)
    throw invalidResponse();
  return value;
}

const withoutReading = (name: string, state: CameraState): Camera => ({
  name,
  state,
  fps: null,
  quality: null,
  reconnects: null,
  stalls: null,
});

/**
 * Cameras come from the configuration, because `/api/stats` reports a disabled camera like a dead
 * one. A camera missing from the statistics (a role limited to some cameras) is unknown.
 */
export function parseCameras(config: unknown, stats: unknown, secret: string): Camera[] {
  const configured = Object.entries(record(record(config).cameras));
  const readings = record(record(stats).cameras);
  if (configured.length > FRIGATE_MAX_CAMERAS) throw invalidResponse();
  return configured
    .map(([key, settings]): Camera => {
      const name = text(key, secret);
      const { enabled } = record(settings);
      if (typeof enabled !== 'boolean') throw invalidResponse();
      if (!enabled) return withoutReading(name, 'disabled');
      if (!Object.hasOwn(readings, name)) return withoutReading(name, 'unknown');
      const reading = record(readings[name]);
      const fps = number(reading.camera_fps);
      return {
        name,
        state: fps === null ? 'unknown' : fps >= ONLINE_FPS ? 'online' : 'offline',
        fps,
        quality: qualities.find((quality) => quality === reading.connection_quality) ?? null,
        reconnects: number(reading.reconnects_last_hour),
        stalls: number(reading.stalls_last_hour),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Only the label and the start time are read; media fields are never touched. */
export function parseEventPage(body: unknown, secret: string): EventReading[] {
  if (!Array.isArray(body) || body.length > FRIGATE_EVENT_PAGE) throw invalidResponse();
  return body.map((item) => {
    const event = record(item);
    // Unix seconds, far above the bound for rates and counters.
    const start = number(event.start_time, 100_000_000_000);
    if (start === null) throw invalidResponse();
    return { label: text(event.label, secret), start };
  });
}

export function summarize(
  cameras: Camera[],
  events: readonly EventReading[],
  truncated: boolean,
): Summary {
  const counts = { online: 0, offline: 0, disabled: 0, unknown: 0 };
  for (const camera of cameras) counts[camera.state] += 1;
  const labels = new Map<string, number>();
  for (const { label } of events) labels.set(label, (labels.get(label) ?? 0) + 1);
  return {
    cameras,
    counts,
    events: {
      total: events.length,
      truncated,
      labels: [...labels]
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
        .slice(0, MAX_LABELS),
    },
  };
}

const isCount = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0;
const isReading = (value: unknown) =>
  value === null || (typeof value === 'number' && Number.isFinite(value) && value >= 0);

/** Checks an observation before it is displayed; null when it is not one of ours. */
export function parseSummary(value: unknown): Summary | null {
  const data = value as Summary | null;
  if (
    !data ||
    !Array.isArray(data.cameras) ||
    data.cameras.length > FRIGATE_MAX_CAMERAS ||
    !data.cameras.every(
      (camera) =>
        typeof camera?.name === 'string' &&
        states.includes(camera.state) &&
        (camera.quality === null || qualities.includes(camera.quality)) &&
        [camera.fps, camera.reconnects, camera.stalls].every((reading) => isReading(reading)),
    ) ||
    !data.counts ||
    !states.every((state) => isCount(data.counts[state])) ||
    !data.events ||
    !isCount(data.events.total) ||
    typeof data.events.truncated !== 'boolean' ||
    !Array.isArray(data.events.labels) ||
    !data.events.labels.every((item) => typeof item?.label === 'string' && isCount(item.count))
  )
    return null;
  return data;
}
