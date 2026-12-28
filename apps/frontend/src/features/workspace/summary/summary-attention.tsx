import { ProbableCauses } from '@/features/monitoring/failure-analysis/index';
import { NothingToDo, SlowList, SummaryCard } from '@/features/workspace/summary-cards';
import { coverageOf } from '@/features/monitoring/status-summary';
import { t } from '@/i18n';
import type { SummaryView } from './summary-content';
import type { Drawing } from './summary-drawing';
import { Empty } from './summary-empty';

/** What needs a look now: what is down, what is slow, or that there is nothing to do. */
export const renderAttention: (drawing: Drawing) => SummaryView = ({
  data,
  sources,
  health,
  area,
  openEntry,
  navigate,
  shows,
}) => {
  const { downNow, summary, quietNow } = health;
  const slowShown = shows('slow');
  const calm = !summary.measurement && downNow.length === 0 && summary.slow.length === 0;
  const title = t('homeview.attention');
  if (calm && !data.statusError && summary.unknown === 0) {
    let latest = 0;
    for (const { id } of health.entries) {
      const attempt = data.statuses[id]?.lastAttempt;
      if (!attempt || data.blockedIds.has(id)) continue;
      const at = Date.parse(attempt);
      if (at > latest) latest = at;
    }
    return {
      title,
      fit: true,
      rows: 1,
      node: <NothingToDo coverage={coverageOf(summary, data.statusError)} latest={latest} />,
    };
  }
  return {
    fit: true,
    title,
    // Fit grows with the real content, so cap the reserved span to keep below-card gaps tight.
    rows: calm ? 2 : Math.min(4, Math.ceil(downNow.length / 2) + (summary.slow.length > 0 ? 2 : 1)),
    node: summary.measurement ? (
      <Empty
        title={title}
        text={`${summary.title}. ${summary.subtitle}`}
        action={{
          label: t('banner.measurement.action'),
          onClick: () => navigate('/manage/integrations'),
        }}
      />
    ) : downNow.length > 0 ? (
      <>
        <ProbableCauses
          alwaysOpen
          compact
          down={downNow.filter((service) => !quietNow(service.id))}
          quiet={downNow.filter((service) => quietNow(service.id))}
          incidents={sources.overview?.open}
          impacts={area.model.impacts}
          hostPaths={area.model.hostPaths}
          onOpen={(service) => openEntry(service.id)}
          onAcknowledge={(members, minutes) => void area.actions.acknowledge(members, minutes)}
          onShowAgain={(members) => void sources.attention.clear(members.map((item) => item.id))}
        />
        {slowShown && summary.slow.length > 0 && (
          <SummaryCard title={t('homeview.attention.slow')}>
            <SlowList lines={summary.slow} />
          </SummaryCard>
        )}
      </>
    ) : (
      <SummaryCard title={title}>
        {!slowShown || summary.slow.length === 0 ? (
          <NothingToDo coverage={coverageOf(summary, data.statusError)} />
        ) : (
          <>
            <h3 className="text-xs font-medium text-muted-foreground">
              {t('homeview.attention.slow')}
            </h3>
            <SlowList lines={summary.slow} />
          </>
        )}
      </SummaryCard>
    ),
  };
};
