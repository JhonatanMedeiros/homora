import type { Service } from '@homora/shared';
import {
  dependsOn,
  upstreamChain,
  usedBy,
  type Dependency,
} from '@/features/topology/dependencies';
import { Button } from '@homora/ui/button';
import { type TileNote } from '@/features/topology/use-host-map-diagram';
import { type HostConnection, type HostInventories, type Impact } from '@/features/topology/hosts';
import { type MapContainer } from '@/features/topology/map-layout';
import { hostOf, type ServiceStatus } from '@/lib/services';
import { type MapEdit } from '@/features/topology/use-host-map-editing';
import { type MapView } from '@/features/topology/host-map-filter';
import { isProblem, nodeSummary } from '@/features/topology/host-health';
import type { HostMapServicePanelProps } from '@/features/topology/use-host-map-service-panel';
import { t } from '@/i18n';

import type { useHostMapState } from './use-host-map-state';
export type { MapEdit } from '@/features/topology/use-host-map-editing';

export type Props = {
  edit?: MapEdit;
  cardDetails?: (service: Service) => Pick<HostMapServicePanelProps, 'monitor' | 'extras'>;
  /** Manual dependencies, shown as "Depends on" and "Used by". */
  dependencies?: Dependency[];
  /** "May be affected through ..." hints by service id, from manual dependencies. */
  notes?: Record<number, string>;
  /** Name of the page a service is on; undefined with a single page. */
  pageName?: (service: Service) => string | undefined;
  /** When the open incident of a service began, if it has one. */
  downSince?: (service: Service) => number | undefined;
  services: Service[];
  connections: HostConnection[];
  inventories: HostInventories;
  statuses: Record<number, ServiceStatus>;
  blockedIds: Set<number>;
  onRefresh: () => void;
  onListView: () => void;
  /** Leaves the map for the Home cards. */
  onHome?: () => void;
  onOpenCard: (service: Service) => void;
  onChangeHost: (service: Service) => void;
  onAddService?: () => void;
};

export const IMPACT_TEXT = {
  'host-offline': 'hosts.impact.hostOffline',
  'guest-stopped': 'hosts.impact.guestStopped',
  'service-down': 'hosts.impact.serviceDown',
  unknown: 'hosts.impact.unknown',
} as const;
export const impactText = (impact: Impact) =>
  impact in IMPACT_TEXT ? t(IMPACT_TEXT[impact as keyof typeof IMPACT_TEXT]) : null;

export const EMPTY_VIEW = (services: Service[]): MapView => ({
  collapsed: new Set(),
  dimmedNodes: new Set(),
  dimmedContainers: new Set(),
  dimmedGuests: new Set(),
  dimmedServices: new Set(),
  matches: null,
  counts: { all: services.length, problems: 0, unlinked: 0 },
});

/** What HostMap shows, worked out from its state. */
export function hostMapView(base: ReturnType<typeof useHostMapState>) {
  const {
    dependencies,
    notes,
    services,
    statuses,
    blockedIds,
    onOpenCard,
    onChangeHost,
    pageName,
    downSince,
    setSelection,
    query,
    filter,
    healthOf,
    model,
    editing,
    suggestions,
    byGroup,
    baseView,
    view,
    layout,
    impactOf,
    selectedService,
    canEdit,
  } = base;

  const problemIds = new Set(
    layout.containers
      .filter((container) =>
        container.node
          ? nodeSummary(container.node, healthOf).problem
          : container.services.some((item) => isProblem(healthOf(item.service))),
      )
      .map((container) => container.id),
  );

  const noteOf = (service: Service): TileNote | null => {
    const candidate = suggestions.candidateOf(service.id);
    if (candidate)
      return {
        text: t('map.suggest.note', { guest: candidate.name }),
        tone: 'suggestion',
      };
    return { text: hostOf(service.url) };
  };

  const unlinkedActions = (container: MapContainer) => {
    if (container.kind !== 'unlinked' || !canEdit) return null;
    return (
      <span className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="pointer-coarse:h-11"
          disabled={suggestions.status === 'loading'}
          onClick={() => void suggestions.load()}
        >
          {t(suggestions.status === 'loading' ? 'map.unlinked.finding' : 'map.unlinked.find')}
        </Button>
        {suggestions.bulk.length > 0 && (
          <Button
            type="button"
            size="sm"
            className="pointer-coarse:h-11"
            onClick={() =>
              void editing.linkMany(
                suggestions.bulk.flatMap(({ serviceId, candidate }) => {
                  const service = services.find((item) => item.id === serviceId);
                  return service ? [{ service, host: candidate.host }] : [];
                }),
              )
            }
          >
            {t('map.unlinked.linkSuggested', {
              count: suggestions.bulk.length,
            })}
          </Button>
        )}
      </span>
    );
  };

  const panelService = selectedService && {
    service: selectedService,
    impactServices: services,
    status: statuses[selectedService.id],
    blocked: blockedIds.has(selectedService.id),
    runsOn: editing.panelRunsOn(selectedService),
    page: pageName?.(selectedService),
    impact: [impactText(impactOf(selectedService)), notes[selectedService.id]]
      .filter(Boolean)
      .join(' · '),
    downSince: downSince?.(selectedService),
    chain: upstreamChain(selectedService.id, dependencies).map((id) => ({
      id,
      name: editing.nameOf(id),
    })),
    external: Boolean(selectedService.hostExternal),
    suggestion: (() => {
      const candidate = suggestions.candidateOf(selectedService.id);
      return candidate
        ? {
            guest: candidate.name,
            strong: candidate.strength === 'strong',
            ambiguous: candidate.ambiguous,
            evidence: candidate.evidence.map((item) =>
              t(`hosts.evidence.${item.kind}`, { address: item.address ?? '' }),
            ),
          }
        : undefined;
    })(),
    dependsOnList: dependsOn(selectedService.id, dependencies).map((id) => ({
      id,
      name: editing.nameOf(id),
    })),
    usedByList: usedBy(selectedService.id, dependencies).map((id) => ({
      id,
      name: editing.nameOf(id),
    })),
    onSelect: (id: number) => setSelection({ kind: 'service', id }),
    onAddDependency: () => editing.setPicking(selectedService.id),
    onRemoveDependency: (id: number) => void editing.unpick(selectedService.id, id),
    onOpenCard: () => onOpenCard(selectedService),
    onChangeHost: () => onChangeHost(selectedService),
    onLinkSuggestion: () => {
      const candidate = suggestions.candidateOf(selectedService.id);
      if (candidate) void editing.link(selectedService, candidate.host, candidate.name);
    },
    onDismissSuggestion: () => void suggestions.dismissFor(selectedService),
    onMarkExternal: (external: boolean) => void editing.markExternal(selectedService, external),
  };

  const searching = query.trim() !== '';
  const nothingFound =
    searching &&
    (byGroup
      ? (view.matches?.size ?? 0) === 0
      : baseView.dimmedNodes.size === model.nodes.length &&
        [model.notFound, model.unavailable, model.external, model.unlinked].every((list) =>
          list.every((item) => !baseView.matches?.has(item.id)),
        ));
  const nothingToShow = (filter === 'problems' && view.counts.problems === 0) || nothingFound;
  const hasDependencies = dependencies.length > 0;

  return {
    ...base,
    problemIds,
    noteOf,
    unlinkedActions,
    panelService,
    nothingToShow,
    hasDependencies,
  };
}

export type HostMapScreen = ReturnType<typeof hostMapView>;
