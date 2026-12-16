import { useCallback, useMemo } from 'react';
import type { Service } from '@homora/shared';
import type { Props } from './host-map-props';
import { EMPTY_VIEW } from './host-map-props';
import { healthCompare, serviceHealth } from '../host-health';
import { groupTileView, mapView, type MapFilter, type MapView } from './host-map-filter';
import { buildHostView, serviceImpact } from '../hosts';

/** What the map shows: the health of each service, the hosts they run on and what is filtered. */
export function useHostMapView({
  services,
  connections,
  inventories,
  statuses,
  blockedIds,
  filter,
  query,
  byGroup,
  problemsFirst: preferProblemsFirst,
  collapseHealthy,
  overrides,
}: Pick<Props, 'services' | 'connections' | 'inventories' | 'statuses' | 'blockedIds'> & {
  filter: MapFilter;
  query: string;
  byGroup: boolean;
  problemsFirst: boolean;
  collapseHealthy: boolean;
  overrides: Map<string, boolean>;
}) {
  const healthOf = useCallback(
    (service: Service) => serviceHealth(statuses[service.id], blockedIds.has(service.id)),
    [statuses, blockedIds],
  );
  const problemsFirst = filter === 'problems' || preferProblemsFirst;
  const compare = useMemo(
    () => (problemsFirst ? healthCompare(healthOf) : undefined),
    [problemsFirst, healthOf],
  );
  const model = useMemo(
    () => buildHostView(services, connections, inventories, compare),
    [services, connections, inventories, compare],
  );

  const baseView = mapView({
    model,
    services,
    healthOf,
    filter,
    query,
    collapseHealthy,
    overrides,
  });
  const view: MapView = byGroup
    ? (() => {
        const tiles = groupTileView(services, healthOf, filter, query);
        return {
          ...EMPTY_VIEW(services),
          counts: baseView.counts,
          matches: tiles.matches,
          dimmedServices: tiles.dimmed,
        };
      })()
    : baseView;

  const impactOf = (service: Service) =>
    serviceImpact(
      service,
      statuses[service.id]?.status,
      blockedIds.has(service.id),
      connections,
      inventories,
    );

  return { healthOf, compare, model, baseView, view, impactOf };
}
