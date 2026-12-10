import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEVICE_TIMELINE_LIMIT } from '@homora/device-contract';
import { deviceIncidents } from './incidents.js';

const example = JSON.parse(
  readFileSync(
    new URL('../../../../../packages/device-contract/fixtures/incidents.json', import.meta.url),
    'utf8',
  ),
) as unknown;
const start = Date.UTC(2026, 0, 1);
const hour = 3_600_000;
const outage = (id: number, serviceId: number, startedAt: number, endedAt: number | null) => ({
  id,
  serviceId,
  startedAt,
  endedAt,
  // Failure details of the server, which must not travel.
  reason: 'timeout',
  httpStatus: null,
  failedChecks: 3,
});
const services = [
  { id: 1, name: 'Media' },
  { id: 2, name: 'Files' },
  { id: 4, name: 'Backup' },
];

describe('device incidents', () => {
  // The phone tests read the same file.
  it('answers exactly the example of the contract, without reasons or notes', () => {
    const answer = deviceIncidents(
      {
        services,
        incidents: [
          outage(2, 2, start + 12 * hour, null),
          outage(3, 99, start + 5 * hour, null),
          outage(1, 1, start + 3 * hour, start + 3 * hour + 600_000),
        ],
        maintenance: [
          {
            id: 1,
            serviceId: 4,
            startsAt: start + 23 * hour,
            endsAt: start + 25 * hour,
            note: 'private note',
          } as { id: number; serviceId: number; startsAt: number; endsAt: number },
        ],
      },
      start + 24 * hour,
    );
    expect(answer).toEqual(example);
  });

  it('bounds the list and says that some were left out', () => {
    const many = Array.from({ length: DEVICE_TIMELINE_LIMIT + 1 }, (_, id) =>
      outage(id, 1, start, start),
    );
    const answer = deviceIncidents({ services, incidents: many, maintenance: [] });
    expect(answer.incidents).toHaveLength(DEVICE_TIMELINE_LIMIT);
    expect(answer.truncated).toBe(true);
  });
});

it('exposes acknowledgement state and aggregate counts without the actor or notes', () => {
  const answer = deviceIncidents(
    {
      services,
      incidents: [outage(2, 2, start, null)],
      maintenance: [],
      acknowledgedIds: new Set([2]),
      alertSummary: { open: 2, acknowledged: 1 },
    },
    start,
  );
  expect(answer.incidents[0].acknowledged).toBe(true);
  expect(answer.alertSummary).toEqual({ open: 2, acknowledged: 1 });
  expect(JSON.stringify(answer)).not.toMatch(/actor|reason|note|secret/u);
});
