import type { Service } from '@homora/shared';
import { dependsOn, upstreamChain, usedBy } from '@/features/topology/dependencies';
import { type TileNote } from '@/features/topology/map-editing/index';
import { hostOf } from '@/lib/services';
import { isProblem, nodeSummary } from '@/features/topology/host-health';
import { evidenceText } from '@/features/topology/suggestions/index';
import { t } from '@/i18n/index';

import type { useHostMapState } from './use-host-map-state';
import { impactText } from './host-map-impact';

/** The host a card probably runs on, with the evidence for it. */
function suggestionOf(
  candidate: ReturnType<ReturnType<typeof useHostMapState>['suggestions']['candidateOf']>,
) {
  return candidate
    ? {
        guest: candidate.name,
        strong: candidate.strength === 'strong',
        ambiguous: candidate.ambiguous,
        evidence: candidate.evidence.map((item) => evidenceText(item)),
      }
    : undefined;
}

/** What the side panel shows about the selected card. */
function servicePanelOf(base: ReturnType<typeof useHostMapState>, selectedService: Service) {
  const { dependencies, notes, services, statuses, blockedIds, onOpenCard, onChangeHost } = base;
  const { pageName, downSince, setSelection, editing, suggestions, impactOf } = base;
  return {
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
    suggestion: suggestionOf(suggestions.candidateOf(selectedService.id)),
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
}

/** What HostMap shows, worked out from its state. */
export function hostMapView(base: ReturnType<typeof useHostMapState>) {
  const { dependencies, query, filter, healthOf, model, suggestions, byGroup } = base;
  const { baseView, view, layout, selectedService } = base;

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

  const panelService = selectedService && servicePanelOf(base, selectedService);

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
    panelService,
    nothingToShow,
    hasDependencies,
  };
}

export type HostMapScreen = ReturnType<typeof hostMapView>;
