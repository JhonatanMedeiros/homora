/** The history of one connection, with its period: figures, charts and the list. */
import { useId, useState } from 'react';
import type { Connection } from '@homora/contracts';
import { SPEEDTEST_DAYS } from '@homora/shared';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { LoadErrorAlert } from '@/components/load-error-alert';
import { SectionSkeleton } from '@/components/skeletons';
import { t } from '@/i18n';
import { SpeedtestFigures } from './speedtest-figures';
import { SpeedtestListed } from './speedtest-listed';
import { usePeriodTests, type Period } from './speedtest-period';

export function SpeedtestConnection({ connection }: { connection: Connection }) {
  const [days, setDays] = useState<Period>('30');
  const tests = usePeriodTests(connection.id, days);
  const { data, isError, refetch } = tests.first;
  const id = useId();
  const { name } = connection;
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="m-0 min-w-0 text-base font-semibold break-words">
          {t('speedhistory.of', { name })}
        </h2>
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={1}
          value={days}
          onValueChange={(value) => value && setDays(value as Period)}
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
      {data && tests.results.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('speedhistory.empty')}</p>
      ) : null}
      {data && tests.results.length > 0 ? (
        <>
          <SpeedtestFigures tests={tests} />
          {/* A new period starts on its first page. */}
          <SpeedtestListed key={days} connection={connection} days={days} tests={tests} />
          <p className="m-0 text-xs text-muted-foreground">{t('speedhistory.hint')}</p>
        </>
      ) : null}
    </section>
  );
}
