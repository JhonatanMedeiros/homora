import { expect, it, vi } from 'vitest';
import type { WidgetSourceContext } from '../../source.js';
import { healthchecksJobsSource } from './source.js';

type ReadIntegration = NonNullable<WidgetSourceContext['readIntegration']>;

it('restricts and tags connection queries and projects the returned fields', async () => {
  expect(healthchecksJobsSource.parseQuery({ connectionId: '0' })).toBeNull();
  expect(healthchecksJobsSource.parseQuery({ connectionId: '1', other: 'x' })).toBeNull();
  const query = healthchecksJobsSource.parseQuery({ connectionId: '4' })!;
  expect(query.cacheTags).toEqual(['integration:4']);
  const readIntegration = vi.fn<ReadIntegration>(async () => ({
    checks: [{ name: 'Job', status: 'down', lastPing: null, secret: 'private' }],
    total: 1,
    fetchedAt: 123,
    stale: false,
    secret: 'private',
  }));
  const result = await healthchecksJobsSource.read(query.params, {
    fetch: vi.fn<WidgetSourceContext['fetch']>(),
    now: () => 123,
    readIntegration,
  });
  expect(readIntegration).toHaveBeenCalledWith(4, 'job-checks', {});
  expect(result).toEqual({
    checks: [{ name: 'Job', status: 'down', lastPing: null }],
    total: 1,
    fetchedAt: 123,
    stale: false,
  });
});

it('rejects malformed data rather than showing it as a successful reading', async () => {
  const query = healthchecksJobsSource.parseQuery({ connectionId: '4' })!;
  const samples = [
    null,
    { checks: [], total: 1, fetchedAt: NaN, stale: false },
    {
      checks: [{ name: 'Job', status: 'up', lastPing: 'bad' }],
      total: 1,
      fetchedAt: 10,
      stale: false,
    },
  ];
  await Promise.all(
    samples.map(async (data) => {
      await expect(
        healthchecksJobsSource.read(query.params, {
          fetch: vi.fn<WidgetSourceContext['fetch']>(),
          now: () => 123,
          readIntegration: vi.fn<ReadIntegration>(async () => data),
        }),
      ).rejects.toThrow('Could not parse source response.');
    }),
  );
});
