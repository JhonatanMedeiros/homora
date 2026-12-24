/** The history of one connection, with its period and page. */
import { useState } from 'react';
import { integrations, type Connection } from '@homora/contracts';
import { SPEEDTEST_DAYS, type SpeedtestDays } from '@homora/shared';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { LoadErrorAlert } from '@/components/load-error-alert';
import { SectionSkeleton } from '@/components/skeletons';
import { Pager } from '@/features/catalog/inventory/index';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { SpeedtestCharts, SpeedtestList } from './speedtest-results';

/** As the integration asks its service for them. */
const PAGE_SIZE = 25;

export function SpeedtestConnection({ connection }: { connection: Connection }) {
  const [days, setDays] = useState<SpeedtestDays | 'all'>('30');
  const [page, setPage] = useState(1);
  const { data, isError, refetch } = useApiQuery(
    integrations.speedtests,
    { params: { id: connection.id }, query: days === 'all' ? { page } : { page, days } },
    { refetchInterval: 60_000 },
  );
  const { name } = connection;
  // The list got shorter since this page was offered: tests left the period.
  if (data && data.page === page && page > data.lastPage) setPage(data.lastPage);
  return (
    <li className="flex min-w-0 flex-col gap-3 border-b pb-4 last:border-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-medium break-words">{name}</h3>
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={1}
          value={days}
          onValueChange={(value) => {
            if (!value) return;
            setDays(value as SpeedtestDays | 'all');
            setPage(1);
          }}
          aria-label={t('speedhistory.periodNamed', { name })}
          className="max-w-full flex-wrap"
        >
          {[...SPEEDTEST_DAYS, 'all' as const].map((item) => (
            <ToggleGroupItem key={item} value={item} className="pointer-coarse:h-11">
              {t(`speedhistory.period.${item}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {isError && data ? (
        <p role="alert" className="text-sm">
          {t('speedhistory.stale')}
        </p>
      ) : null}
      {!data && isError ? (
        <LoadErrorAlert message={t('speedhistory.loadError')} onRetry={() => void refetch()} />
      ) : null}
      {!data && !isError ? <SectionSkeleton label={t('common.loading')} /> : null}
      {data ? (
        data.results.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('speedhistory.empty')}</p>
        ) : (
          <>
            <SpeedtestCharts results={data.results} name={name} />
            {data.lastPage > 1 ? (
              <p className="text-xs text-muted-foreground">
                {t('speedhistory.pageOnly', { total: data.total })}
              </p>
            ) : null}
            <SpeedtestList results={data.results} />
          </>
        )
      ) : null}
      {data ? <Pager page={page} pageSize={PAGE_SIZE} total={data.total} onPage={setPage} /> : null}
    </li>
  );
}
