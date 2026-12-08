import { expect, it } from 'vitest';
import { deviceStatusSchema } from './device-responses.js';
import { inbox } from './notifications.js';

it('preserves optional capacity and its maintenance state in the device response', () => {
  const base = {
    version: 1,
    generatedAt: '2026-01-01T00:00:00.000Z',
    features: ['capacity'],
    summary: { total: 0, online: 0, offline: 0, unknown: 0, degraded: 0 },
    groups: [],
    services: [],
  };
  const capacity = {
    items: [
      {
        id: 'd7fe67be-c101-4358-9e02-8b5a30a49c0d',
        name: 'Synthetic memory',
        metric: 'memory',
        freshness: 'fresh',
        severity: 'critical',
        maintenance: 'active',
        percent: 95,
        observedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    truncated: false,
  };
  expect(deviceStatusSchema.parse({ ...base, capacity }).capacity).toEqual(capacity);
  expect(deviceStatusSchema.parse(base).capacity).toBeUndefined();
});

it('preserves capacity event kinds in the notification inbox response', () => {
  const event = {
    id: 1,
    serviceId: null,
    incidentId: null,
    kind: 'capacity-critical',
    serviceName: 'Synthetic memory',
    confirmedAt: 1,
    startedAt: 1,
    endedAt: null,
    reason: 'memory',
    httpStatus: null,
    readAt: null,
  };
  expect(
    inbox.list.response.parse({ items: [event], unread: 1, nextBefore: null }).items[0],
  ).toEqual(event);
});
