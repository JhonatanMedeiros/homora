import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DeviceIncidents } from '@homora/device-contract';
import { timeline } from './timeline.ts';

// Local times, so that the days are the same in every time zone.
const at = (day: number, hour: number) => new Date(2026, 0, day, hour).toISOString();
const outage = (id: number, startedAt: string, endedAt: string | null) => ({
  id,
  serviceId: id,
  serviceName: `Service ${id}`,
  startedAt,
  endedAt,
});
const window = (id: number, startsAt: string, endsAt: string) => ({
  id,
  serviceId: id,
  serviceName: `Service ${id}`,
  startsAt,
  endsAt,
});
const answer: DeviceIncidents = {
  version: 1,
  generatedAt: at(3, 12),
  days: 30,
  truncated: false,
  incidents: [
    outage(1, at(1, 8), null),
    outage(2, at(2, 9), at(2, 10)),
    outage(3, at(3, 1), at(3, 2)),
    outage(4, at(2, 23), at(3, 0)),
  ],
  maintenance: [
    window(5, at(3, 11), at(3, 13)),
    window(6, at(4, 1), at(4, 2)),
    window(7, at(3, 1), at(3, 2)),
  ],
};

test('puts open outages apart and groups the others by the day they started', () => {
  const { open, days } = timeline(answer, Date.parse(at(3, 12)));
  assert.deepEqual(
    open.map((item) => item.id),
    [1],
  );
  assert.deepEqual(
    days.map((day) => [day.day, day.incidents.map((item) => item.id)]),
    [
      [at(3, 0), [3]],
      [at(2, 0), [4, 2]],
    ],
  );
});

test('separates maintenance in progress from scheduled, and drops what ended', () => {
  const { current, scheduled } = timeline(answer, Date.parse(at(3, 12)));
  assert.deepEqual(
    [current, scheduled].map((list) => list.map((item) => item.id)),
    [[5], [6]],
  );
});
