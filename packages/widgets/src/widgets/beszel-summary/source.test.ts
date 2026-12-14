import { expect, it, vi } from 'vitest';
import type { WidgetSourceContext } from '../../source.js';
import { beszelSummarySource } from './source.js';

type ReadIntegration = NonNullable<WidgetSourceContext['readIntegration']>;

const summary = {
  counts: { up: 2, down: 1, paused: 1, pending: 0, stale: 0, unknown: 0 },
  total: 4,
  attention: 1,
  worst: [
    {
      id: 'bbbbbbbbbbbbbbb',
      name: 'system-b',
      state: 'down',
      cpu: 80,
      memory: null,
      disk: 10,
      updated: '2026-06-01T11:00:00.000Z',
      host: 'hub.example.test',
    },
  ],
  fetchedAt: 123,
  stale: false,
  secret: 'beszel-test-password',
};

it('reads the fixed host summary and drops fields that are not the widget contract', async () => {
  expect(beszelSummarySource.parseQuery({ connectionId: '0' })).toBeNull();
  expect(beszelSummarySource.parseQuery({ connectionId: '4', filter: 'up' })).toBeNull();
  const query = beszelSummarySource.parseQuery({ connectionId: '4' })!;
  expect(query.cacheTags).toEqual(['integration:4']);
  const readIntegration = vi.fn<ReadIntegration>(async () => summary);
  const result = await beszelSummarySource.read(query.params, {
    fetch: vi.fn<WidgetSourceContext['fetch']>(),
    now: () => 123,
    readIntegration,
  });
  expect(readIntegration).toHaveBeenCalledWith(4, 'host-summary', {});
  expect(result.worst).toEqual([
    {
      id: 'bbbbbbbbbbbbbbb',
      name: 'system-b',
      state: 'down',
      cpu: 80,
      memory: null,
      disk: 10,
      updated: '2026-06-01T11:00:00.000Z',
    },
  ]);
  expect(JSON.stringify(result)).not.toContain('example.test');
  expect(JSON.stringify(result)).not.toContain('beszel-test-password');
  expect(result.counts.paused).toBe(1);
  expect(result.counts.up).toBe(2);
});

it('accepts a system id in the legacy hub shape', async () => {
  const query = beszelSummarySource.parseQuery({ connectionId: '4' })!;
  const result = await beszelSummarySource.read(query.params, {
    fetch: vi.fn<WidgetSourceContext['fetch']>(),
    now: () => 123,
    readIntegration: vi.fn<ReadIntegration>(async () => ({
      ...summary,
      worst: [{ ...summary.worst[0], id: 'sys3357a29d23fe77' }],
    })),
  });
  expect(result.worst[0]?.id).toBe('sys3357a29d23fe77');
});

it('rejects a reading that would show paused or up as a worst case', async () => {
  const query = beszelSummarySource.parseQuery({ connectionId: '4' })!;
  const samples = [
    null,
    { ...summary, worst: [{ ...summary.worst[0], state: 'paused' }] },
    { ...summary, worst: [{ ...summary.worst[0], state: 'up' }] },
    { ...summary, attention: 0 },
    { ...summary, fetchedAt: Number.NaN },
  ];
  await Promise.all(
    samples.map(async (data) => {
      await expect(
        beszelSummarySource.read(query.params, {
          fetch: vi.fn<WidgetSourceContext['fetch']>(),
          now: () => 123,
          readIntegration: vi.fn<ReadIntegration>(async () => data),
        }),
      ).rejects.toThrow('Could not parse source response.');
    }),
  );
});
