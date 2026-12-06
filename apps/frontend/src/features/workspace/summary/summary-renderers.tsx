import type { Service } from '@homora/shared';
import type { SummaryWidgetType } from '@homora/widgets/summary';
import { PinnedRow } from '@/features/workspace/pinned-row';
import { ProposalsCard } from '@/features/workspace/proposals-card';
import { ServiceWindows } from '@/features/workspace/service-windows';
import {
  AvailabilityCard,
  LatencyCard,
  UpcomingMaintenance,
} from '@/features/workspace/summary-cards';
import { StateStrip } from '@/features/workspace/state-strip';
import { averageUptime, HealthFigures } from '@/features/monitoring/health-figures';
import { t } from '@/i18n';
import type { SummaryView } from './summary-content';
import { renderAttention } from './summary-attention';
import type { Drawing } from './summary-drawing';
import { Empty } from './summary-empty';
import { renderHosts, renderProbes } from './summary-hosts-probes';

export type { Drawing } from './summary-drawing';

/** How each of the Summary's own widgets is drawn from the health in its scope. */
export const summaryRenderers: Record<SummaryWidgetType, (drawing: Drawing) => SummaryView> = {
  'summary-attention': renderAttention,
  'summary-hosts': renderHosts,
  'summary-probes': renderProbes,
  'summary-pinned': ({ data, services, scoped, openService, navigate }) => {
    const pinned = services
      .filter((service: Service) => service.pinned)
      .sort((a, b) => (a.pinnedPosition ?? Infinity) - (b.pinnedPosition ?? Infinity));
    return {
      fit: true,
      title: t('pinned.title'),
      node:
        pinned.length > 0 ? (
          <PinnedRow
            services={pinned}
            statuses={data.statuses}
            blockedIds={data.blockedIds}
            onDetails={(service) => openService(service.id)}
          />
        ) : (
          <Empty
            title={t('pinned.title')}
            text={t(scoped ? 'summarygrid.pinned.noneHere' : 'summarygrid.pinned.empty')}
            action={{ label: t('summarygrid.pinned.go'), onClick: () => navigate('/services') }}
          />
        ),
    };
  },
  'summary-services': ({ health, openEntry }) => ({
    title: t('summaryWidgets.services'),
    node: <ServiceWindows windows={health.summary.windows} onSelect={openEntry} />,
  }),
  'summary-figures': ({ sources, health, range }) => ({
    fit: true,
    title: t('summaryWidgets.figures'),
    node: (
      <section aria-label={t('homeview.figures')}>
        <HealthFigures
          average={averageUptime(health.entries, sources.uptime)}
          monitored={health.entries.length - health.summary.blocked}
          range={range}
          overview={sources.overview}
          certs={health.summary.certs}
        />
      </section>
    ),
  }),
  'summary-proposals': ({ pending, navigate }) => ({
    title: t('summaryWidgets.proposals'),
    absent: pending === 0,
    node: <ProposalsCard pending={pending} onReview={() => navigate('/manage/agents')} />,
  }),
  'summary-status': ({ health, showState }) => ({
    fit: true,
    title: t('summaryWidgets.status'),
    node: <StateStrip counts={health.countsWithProbes} onSelect={showState} />,
  }),
  'summary-availability': ({ sources }) => ({
    title: t('homeview.availability'),
    node: <AvailabilityCard sla={sources.overview?.sla} />,
  }),
  'summary-latency': ({ data, sources, health, openEntry }) => ({
    title: t('homeview.latency'),
    node: (
      <LatencyCard
        entries={health.entries}
        statuses={data.statuses}
        settings={sources.overview?.settings}
        onSelect={openEntry}
      />
    ),
  }),
  'summary-maintenance': ({ sources, health, scoped, navigate }) => {
    const known = new Set(health.entries.map((entry) => entry.id));
    const { windows } = sources.maintenance;
    return {
      title: t('homeview.maintenance'),
      node: (
        <UpcomingMaintenance
          windows={scoped ? windows?.filter((window) => known.has(window.serviceId)) : windows}
          now={sources.clock}
          nameOf={(id) =>
            health.entries.find((entry) => entry.id === id)?.name ?? t('maintview.unknownService')
          }
          onAll={() => navigate('/maintenance')}
        />
      ),
    };
  },
};
