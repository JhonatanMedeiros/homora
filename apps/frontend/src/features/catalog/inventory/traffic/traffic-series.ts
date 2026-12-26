/** What a traffic history says bar by bar: rates, the latest one, and what nobody measured. */
import type { TrafficDevice, TrafficHistory } from '@homora/contracts';
import { reversed } from '@homora/utils';

/** OpenWrt interfaces are named freely: only `wan` and its numbered or backup siblings are one. */
const WAN = /^wan(?:b|[_-]?\d+)?$/iu;

export const isWan = (device: TrafficDevice) => device.names.some((name) => WAN.test(name));

/** Ids a source uses instead of a device name, as RouterOS (`*1`) and UniFi (`uuid:wan1`) do. */
const OPAQUE = /^\*|:/u;

/** The device and its interfaces, without an id that says nothing to a person. */
export function trafficDeviceLabel({ device, names }: TrafficDevice) {
  if (names.length === 0) return device;
  const named = names.join(', ');
  return OPAQUE.test(device) ? named : `${device} (${named})`;
}

/** Average bits per second over the time measured; null where nothing was. */
export const rate = (bytes: number | null, coveredMs: number) =>
  bytes === null || coveredMs <= 0 ? null : (bytes * 8_000) / coveredMs;

export type Bar = { at: number; down: number | null; up: number | null };

/** The step under way with nothing yet is not a hole in the history. */
const closed = ({ points, stepMs, to }: TrafficHistory) =>
  points.filter((point) => point.coveredMs > 0 || point.at + stepMs <= to);

export const barsOf = (history: TrafficHistory): Bar[] =>
  closed(history).map((point) => ({
    at: point.at,
    down: rate(point.rxBytes, point.coveredMs),
    up: rate(point.txBytes, point.coveredMs),
  }));

export const latestOf = (bars: readonly Bar[]) => reversed(bars).find((bar) => bar.down !== null);

/** Stretches with no measurement at all, and how long they add up to. */
export function gapsOf(history: TrafficHistory) {
  let count = 0;
  let steps = 0;
  let open = false;
  for (const point of closed(history)) {
    const missing = point.coveredMs <= 0;
    if (missing) {
      steps += 1;
      if (!open) count += 1;
    }
    open = missing;
  }
  return { count, ms: steps * history.stepMs };
}

/** Rounded down, so a period with a hole in it never reads as wholly measured. */
export const coveredShare = ({ coveredMs, from, to }: TrafficHistory) =>
  Math.min(1, Math.floor((coveredMs / Math.max(1, to - from)) * 100) / 100);
