import type { DeviceRange, DeviceServiceDetail } from '@homora/device-contract';
import type { Incident, LatencySeries, UptimeSummary } from '@homora/shared';

/** How many of the latest incidents travel with the detail. */
export const DEVICE_INCIDENT_LIMIT = 10;

export type DeviceServiceDetailSources = {
  serviceId: number;
  range: DeviceRange;
  /** Summary and latency of the same range, read at the same moment. */
  uptime: Pick<UptimeSummary, 'uptimePct' | 'checks' | 'buckets'>;
  latency: Pick<LatencySeries, 'start' | 'bucketMs' | 'points' | 'p50' | 'p95'>;
  incidents: readonly Pick<Incident, 'id' | 'startedAt' | 'endedAt'>[];
};

const time = (value: number) => new Date(value).toISOString();

/** What a device may read about one service: how it did, never how or why a check failed. */
export function deviceServiceDetail(
  { serviceId, range, uptime, latency, incidents }: DeviceServiceDetailSources,
  now: number = Date.now(),
): DeviceServiceDetail {
  return {
    version: 1,
    generatedAt: time(now),
    serviceId,
    range,
    uptimePct: uptime.uptimePct,
    checks: uptime.checks,
    latency: { p50Ms: latency.p50, p95Ms: latency.p95 },
    start: time(latency.start),
    slotMs: latency.bucketMs,
    slots: uptime.buckets.map(({ status }, index) => ({
      status,
      latencyMs: latency.points[index]?.p50 ?? null,
    })),
    incidents: incidents.slice(0, DEVICE_INCIDENT_LIMIT).map(({ id, startedAt, endedAt }) => ({
      id,
      startedAt: time(startedAt),
      endedAt: endedAt === null ? null : time(endedAt),
    })),
  };
}
