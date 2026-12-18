import { useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { ActivityResults } from '@/features/monitoring/activity/index';
import { ActivityFilters } from '@/features/monitoring/activity/index';
import { OperationalSummary } from '@/features/monitoring/activity/index';
import { MonitoringCoverage } from '@/features/monitoring/activity/index';
import type { ActivityKind, ActivityOutcome } from '@/features/monitoring/activity/index';
import { useActivityFeed } from '@/features/monitoring/activity/index';
import { t } from '@/i18n';

export function ActivityPage() {
  const [kind, setKind] = useState<'all' | ActivityKind>('all');
  const [outcome, setOutcome] = useState<'all' | ActivityOutcome>('all');
  const { events, next, failed, loadingMore, loadMore } = useActivityFeed(kind, outcome);

  return (
    <section aria-label={t('activity.title')} className="flex flex-col gap-6">
      <PageHeader title={t('activity.title')} description={t('activity.description')} />
      <OperationalSummary />
      <MonitoringCoverage />
      <ActivityFilters kind={kind} outcome={outcome} onKind={setKind} onOutcome={setOutcome} />
      <ActivityResults
        events={events}
        next={next}
        failed={failed}
        loadingMore={loadingMore}
        filtered={kind !== 'all' || outcome !== 'all'}
        loadMore={() => {
          void loadMore();
        }}
      />
      <p className="text-sm text-muted-foreground">{t('activity.retention')}</p>
    </section>
  );
}
