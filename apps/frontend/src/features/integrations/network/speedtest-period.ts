/** The tests of a period, read page by page where there are few enough to read them all. */
import { useQueries } from '@tanstack/react-query';
import { integrations, type SpeedtestHistory } from '@homora/contracts';
import type { SpeedtestDays } from '@homora/shared';
import { api } from '@/lib/api-client';
import { formatNumber } from '@/i18n';
import { queryClient, queryKeyOf, useApiQuery } from '@/lib/server-state';

/** 200 tests. Past it each page is another request to the service, so no median is claimed. */
export const MEDIAN_PAGES = 8;

export type SpeedtestResult = SpeedtestHistory['results'][number];
export type Period = SpeedtestDays | 'all';

export const pageWhere = (id: number, days: Period, page: number) => ({
  params: { id },
  query: days === 'all' ? { page } : { page, days },
});

export function usePeriodTests(id: number, days: Period) {
  const first = useApiQuery(integrations.speedtests, pageWhere(id, days, 1), {
    refetchInterval: 60_000,
  });
  const claimed = first.data?.lastPage ?? 1;
  const long = claimed > MEDIAN_PAGES;
  // A service that ignores the date filter counts its whole history until a page reaches past the
  // period, so the last page a median could read is asked before the period is called too long.
  const probe = useApiQuery(integrations.speedtests, pageWhere(id, days, MEDIAN_PAGES), {
    enabled: long,
    refetchInterval: 300_000,
  });
  const lastPage = long ? (probe.data?.lastPage ?? claimed) : claimed;
  const readable = lastPage <= MEDIAN_PAGES;
  const tooMany = !readable && !(long && probe.isPending);
  const rest = useQueries(
    {
      queries: Array.from({ length: readable ? lastPage - 1 : 0 }, (_, index) => {
        const where = pageWhere(id, days, index + 2);
        return {
          queryKey: queryKeyOf(integrations.speedtests, where),
          queryFn: ({ signal }: { signal: AbortSignal }) =>
            api.request(integrations.speedtests, { ...where, signal }),
          // Older tests only move along as new ones arrive.
          refetchInterval: 300_000,
        };
      }),
    },
    queryClient,
  );
  const pages = [first.data, ...rest.map((query) => query.data)];
  const complete = readable && pages.every((page) => page !== undefined);
  // A test queued while pages were read moves the list by one: the same id counts once.
  const results = new Map(
    (complete ? pages : [first.data]).flatMap((page) =>
      (page?.results ?? []).map((result) => [result.id, result] as const),
    ),
  );
  return {
    first,
    /** Every test of the period when `complete`, else the newest page. */
    results: [...results.values()],
    complete,
    tooMany,
    failed: rest.some((query) => query.isError && !query.data),
  };
}

export type PeriodTests = ReturnType<typeof usePeriodTests>;

export const formatMs = (value: number) =>
  `${formatNumber(value, { maximumFractionDigits: 1 })} ms`;

export type Metric = 'downloadBps' | 'uploadBps' | 'pingMs' | 'jitterMs';

/** Only a completed test measured something. */
export const measured = (result: SpeedtestResult, metric: Metric) =>
  result.status === 'completed' ? result[metric] : null;

export function median(results: readonly SpeedtestResult[], metric: Metric) {
  const values = results
    .map((result) => measured(result, metric))
    .filter((value) => value !== null)
    .sort((a, b) => a - b);
  if (values.length === 0) return null;
  const half = values.length >> 1;
  const value = values.length % 2 ? values[half]! : (values[half - 1]! + values[half]!) / 2;
  return { value, count: values.length };
}
