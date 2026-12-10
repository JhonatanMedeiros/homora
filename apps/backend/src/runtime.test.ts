import { describe, expect, it, vi } from 'vitest';
import type { ServiceStatus } from './modules/monitoring/index.js';
import { MONITOR_STALE_MS, monitorHealthStatus, publishMonitorCycle } from './runtime.js';

const rows = [] as Parameters<typeof publishMonitorCycle>[1];
const raw: Record<number, ServiceStatus> = {
  1: {
    status: 'unavailable',
    lastAttempt: '2026-01-01T00:00:00.000Z',
    reason: 'no-response',
    httpStatus: null,
    latencyMs: null,
  },
};
const masked: Record<number, ServiceStatus> = {
  1: {
    status: 'unknown',
    lastAttempt: '2026-01-01T00:00:00.000Z',
    reason: 'no-response',
    httpStatus: null,
    latencyMs: null,
    unmeasured: true,
  },
};

describe('monitor health', () => {
  const started = 1_000_000;
  it('stays starting until a cycle finishes, then stalls when the loop stops', () => {
    expect(monitorHealthStatus(null, started, started + MONITOR_STALE_MS)).toBe('starting');
    expect(monitorHealthStatus(null, started, started + MONITOR_STALE_MS + 1)).toBe('stalled');
    expect(monitorHealthStatus(started, started, started + MONITOR_STALE_MS)).toBe('ok');
    expect(monitorHealthStatus(started, started, started + MONITOR_STALE_MS + 1)).toBe('stalled');
  });
});

describe('raw monitor publish', () => {
  it('keeps the raw result and shows everyone else the masked one', () => {
    const publish = vi.fn<(rows: unknown, states: Record<number, ServiceStatus>) => void>();
    const observations = { publish };
    const measurement = {
      observe: vi.fn<(rows: unknown, states: Record<number, ServiceStatus>) => void>(),
      mask: vi.fn<() => Record<number, ServiceStatus>>(() => masked),
    };
    const degradedSince = {
      observe: vi.fn<(rows: unknown, states: Record<number, ServiceStatus>) => void>(),
    };
    const notifications = {
      publish: vi.fn<(rows: unknown, states: Record<number, ServiceStatus>) => void>(),
    };
    const incidents = {
      observe: vi.fn<(rows: unknown, states: Record<number, ServiceStatus>) => void>(),
    };
    publishMonitorCycle(
      { observations, measurement, degradedSince, notifications, incidents, log: silent },
      rows,
      raw,
    );
    expect(observations.publish).toHaveBeenCalledWith(rows, raw);
    expect(measurement.observe).toHaveBeenCalledWith(rows, raw);
    expect(degradedSince.observe).toHaveBeenCalledWith(rows, masked);
    expect(notifications.publish).toHaveBeenCalledWith(rows, masked);
    expect(incidents.observe).toHaveBeenCalledWith(rows, masked);
  });
});

describe('isolated monitor publish', () => {
  it('does not create service incidents when the measurement guard fails', () => {
    const incidents = {
      observe: vi.fn<(rows: unknown, states: Record<number, ServiceStatus>) => void>(),
    };
    publishMonitorCycle(
      {
        observations: {
          publish: () => {
            throw new Error('disk');
          },
        },
        measurement: {
          observe: () => {
            throw new Error('guard');
          },
          mask: () => masked,
        },
        degradedSince: { observe: () => {} },
        notifications: { publish: () => {} },
        incidents,
        log: silent,
      },
      rows,
      raw,
    );
    expect(incidents.observe).not.toHaveBeenCalled();
  });
});

const silent = { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} };
