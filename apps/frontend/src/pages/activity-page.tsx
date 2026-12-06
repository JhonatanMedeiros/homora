import { useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { ActivityResults } from '@/features/monitoring/activity/activity-results';
import { ActivityFilters } from '@/features/monitoring/activity/activity-filters';
import { OperationalSummary } from '@/features/monitoring/activity/operational-summary';
import { MonitoringCoverage } from '@/features/monitoring/activity/monitoring-coverage';
import type { ActivityKind, ActivityOutcome } from '@/features/monitoring/activity/activity-model';
import { useActivityFeed } from '@/features/monitoring/activity/use-activity-feed';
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
        loadMore={loadMore}
      />
      <p className="text-sm text-muted-foreground">{t('activity.retention')}</p>
    </section>
  );
}
