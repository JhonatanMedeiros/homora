import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { deviceServiceDetail } from './service-detail.js';

const example = JSON.parse(
  readFileSync(
    new URL(
      '../../../../../packages/device-contract/fixtures/service-detail.json',
      import.meta.url,
    ),
    'utf8',
  ),
) as unknown;
const start = Date.UTC(2026, 0, 1);
const slotMs = 6 * 3_600_000;
const bucket = (status: 'up' | 'partial' | 'down' | 'unknown') => ({
  start: '',
  status,
  checks: 50,
  avgLatencyMs: null,
  // Failure details of the server, which must not travel.
  reason: 'http-status',
  httpStatus: 500,
});
const point = (p50: number | null) => ({
  start: 0,
  p50,
  p95: p50,
  max: p50,
  checks: 1,
});

// The phone tests read the same file.
it('answers exactly the example of the contract, without failure details', () => {
  const incidents = [
    {
      id: 2,
      serviceId: 2,
      startedAt: start + 12 * 3_600_000,
      endedAt: null,
      reason: 'timeout',
      httpStatus: null,
      failedChecks: 3,
    },
    {
      id: 1,
      serviceId: 2,
      startedAt: start + 3 * 3_600_000,
      endedAt: start + 3 * 3_600_000 + 600_000,
      reason: 'http-status',
      httpStatus: 500,
      failedChecks: 10,
    },
  ];
  expect(
    deviceServiceDetail(
      {
        serviceId: 2,
        range: '24h',
        uptime: {
          uptimePct: 96.5,
          checks: 200,
          buckets: [bucket('up'), bucket('partial'), bucket('down'), bucket('unknown')],
        },
        latency: {
          start,
          bucketMs: slotMs,
          points: [point(12), point(30), point(null), point(null)],
          p50: 14,
          p95: 40,
        },
        incidents,
      },
      start + 24 * 3_600_000,
    ),
  ).toEqual(example);
});
