/** The charts of a period and its tests, listed a page at a time. */
import { useState } from 'react';
import { integrations, type Connection } from '@homora/contracts';
import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { LoadErrorAlert } from '@/components/load-error-alert';
import { SectionSkeleton } from '@/components/skeletons';
import { Pager } from '@/features/catalog/inventory/index';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { pageWhere, type Period, type PeriodTests } from './speedtest-period';
import { SpeedtestCharts, SpeedtestList } from './speedtest-results';

/** As the integration asks its service for them. */
const PAGE_SIZE = 25;

export function SpeedtestListed({
  connection,
  days,
  tests,
}: {
  connection: Connection;
  days: Period;
  tests: PeriodTests;
}) {
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const { data, isError, refetch } = useApiQuery(
    integrations.speedtests,
    pageWhere(connection.id, days, page),
    { refetchInterval: 60_000 },
  );
  // The list got shorter since this page was offered: tests left the period.
  if (data && data.page === page && page > data.lastPage) setPage(data.lastPage);
  const { name } = connection;
  return (
    <>
      <SpeedtestCharts
        results={tests.complete ? tests.results : (data?.results ?? [])}
        name={name}
      />
      {!tests.complete && (data?.lastPage ?? 1) > 1 ? (
        <p className="text-xs text-muted-foreground">
          {t('speedhistory.pageOnly', { total: data!.total })}
        </p>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={3}>
            {t('speedhistory.recent')}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex min-w-0 flex-col gap-3">
          {!data && isError ? (
            <LoadErrorAlert message={t('speedhistory.loadError')} onRetry={() => void refetch()} />
          ) : null}
          {!data && !isError ? <SectionSkeleton label={t('common.loading')} /> : null}
          {data ? (
            <SpeedtestList
              results={data.results}
              name={name}
              expanded={expanded || page > 1}
              onExpand={(next) => {
                setExpanded(next);
                if (!next) setPage(1);
              }}
            />
          ) : null}
          {data && (expanded || page > 1) ? (
            <Pager
              page={page}
              pageSize={PAGE_SIZE}
              // Read whole, the period counts itself: a service that ignores the date filter
              // still announces its whole history on the pages before the period ends.
              total={tests.complete ? tests.results.length : data.total}
              onPage={setPage}
            />
          ) : null}
        </CardContent>
      </Card>
    </>
  );
}
