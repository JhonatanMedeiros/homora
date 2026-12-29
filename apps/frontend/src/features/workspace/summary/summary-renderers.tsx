import type { Service } from '@homora/shared';
import type { SummaryWidgetType } from '@homora/widgets/summary';
import { PinnedRow } from '@/features/workspace/organize/index';
import { ProposalsCard } from '@/features/workspace/proposals-card';
import { ServiceWindows } from '@/features/workspace/service-windows';
import {
  AvailabilityCard,
  LatencyCard,
  UpcomingMaintenance,
} from '@/features/workspace/summary-cards';
import { StateStrip } from '@/features/workspace/state-strip';
import { t } from '@/i18n';
import type { SummaryView } from './summary-content';
import { renderAttention } from './summary-attention';
import type { Drawing } from './summary-drawing';
import { Empty } from './summary-empty';
import { renderFigures } from './summary-figures';
import { renderCapacity, renderHosts, renderProbes } from './summary-hosts-probes';

export type { Drawing } from './summary-drawing';

/** How each of the Summary's own widgets is drawn from the health in its scope. */
export const summaryRenderers: Record<SummaryWidgetType, (drawing: Drawing) => SummaryView> = {
  'summary-attention': renderAttention,
  'summary-hosts': renderHosts,
  'summary-probes': renderProbes,
  'summary-capacity': renderCapacity,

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
    fit: true,
    title: t('summaryWidgets.services'),
    rows: Math.max(2, 1 + Math.ceil(health.summary.windows.length / 12)),
    node: <ServiceWindows windows={health.summary.windows} onSelect={openEntry} />,
  }),
  'summary-figures': renderFigures,
  'summary-proposals': ({ pending, navigate }) => ({
    title: t('summaryWidgets.proposals'),
    absent: pending === 0,
    node: <ProposalsCard pending={pending} onReview={() => navigate('/manage/agents')} />,
  }),
  'summary-status': ({ health, showState }) => ({
    fit: true,
    title: t('summaryWidgets.status'),
    node: (
      <section className="flex flex-col gap-2">
        <h2 className="text-xs font-medium text-muted-foreground">
          {t(health.allProbes.length > 0 ? 'homeview.withProbes' : 'homeview.states')}
        </h2>
        <StateStrip counts={health.countsWithProbes} onSelect={showState} />
      </section>
    ),
  }),
  'summary-availability': ({ sources, shows }) => ({
    title: t('homeview.availability'),
    node: <AvailabilityCard sla={sources.overview?.sla} hint={shows('hint')} />,
  }),
  'summary-latency': ({ data, sources, health, openEntry, shows }) => ({
    title: t('homeview.latency'),
    node: (
      <LatencyCard
        hint={shows('hint')}
        entries={health.entries}
        statuses={data.statuses}
        settings={sources.overview?.settings}
        onSelect={openEntry}
      />
    ),
  }),
  'summary-maintenance': ({ sources, health, scoped, navigate, shows }) => {
    const known = new Set(health.entries.map((entry) => entry.id));
    const { windows } = sources.maintenance;
    const shown = scoped ? windows?.filter((window) => known.has(window.serviceId)) : windows;
    return {
      title: t('homeview.maintenance'),
      absent: shown !== undefined && shown.length === 0,
      node: (
        <UpcomingMaintenance
          notes={shows('note')}
          windows={shown}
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
