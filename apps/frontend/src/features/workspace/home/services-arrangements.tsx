import { lazy, Suspense } from 'react';
import { ServicesSkeleton } from '@/components/skeletons';
import { CardWidgets } from '@/features/workspace/widgets/card-widgets';
import { ServiceUptime } from '@/features/monitoring/service-uptime';
import { t } from '@/i18n';

const HostView = lazy(() =>
  import('@/features/topology/host-view').then((module) => ({ default: module.HostView })),
);
const HostMap = lazy(() =>
  import('@/features/topology/host-map').then((module) => ({ default: module.HostMap })),
);
import type { ServicesScreen } from './use-services-screen';

/** The map and the host list: Services arranged by where each one runs. */
export function ServicesArrangements({ screen }: { screen: ServicesScreen }) {
  const {
    data,
    onAddService,
    navigate,
    services,
    statuses,
    blockedIds,
    refresh,
    cardWidgets,
    setArrange,
    uptimeRange,
    setUptimeRange,
    problemsFirst,
    uptime,
    overview,
    tagMap,
    nodeFilter,
    setNodeFilter,
    list,
    deps,
    setLocalFocus,
    mapView,
    hostList,
    hostData,
    pageName,
    dependencyNotes,
  } = screen;
  return (
    <>
      {mapView && services.length > 0 && (
        <Suspense fallback={<ServicesSkeleton label={t('common.loading')} list={list} />}>
          <HostMap
            services={services}
            cardDetails={(service) => ({
              monitor: overview?.settings?.[service.id],
              extras: (
                <>
                  <CardWidgets widgets={cardWidgets[service.id] ?? []} />
                  <ServiceUptime
                    service={service}
                    summary={uptime[service.id]}
                    monitor={overview?.settings?.[service.id]}
                    range={uptimeRange}
                    onRangeChange={setUptimeRange}
                  />
                  {(tagMap[service.id]?.length ?? 0) > 0 && (
                    <ul aria-label={t('form.tags')} className="flex flex-wrap gap-1.5">
                      {tagMap[service.id]!.map((tag) => (
                        <li
                          key={tag}
                          className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground"
                        >
                          {tag}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ),
            })}
            connections={hostData.connections}
            inventories={hostData.inventories}
            statuses={statuses}
            blockedIds={blockedIds}
            onRefresh={() => hostData.connections.forEach((c) => void hostData.reload(c.id, true))}
            onListView={() => setArrange('host')}
            onAddService={onAddService}
            onHome={() => {
              setArrange('group');
              navigate('/');
            }}
            onOpenCard={(service) => {
              setArrange('group');
              setLocalFocus({ id: service.id, nonce: Date.now() });
            }}
            pageName={pageName}
            onChangeHost={(service) => navigate(`/manage/services/${service.id}/edit`)}
            dependencies={deps.dependencies}
            notes={dependencyNotes}
            downSince={(service) => overview?.open[service.id]?.startedAt}
            edit={{
              // The same endpoint the form and the suggestions use, so a link made on the map is
              // identical to one made anywhere else.
              onLinkHost: async (service, next) => {
                const linked = await data.linkHost(service.id, next);
                if (!linked) return false;
                await refresh();
                return true;
              },
              onMarkExternal: async (service, external) => {
                const marked = await data.linkHost(service.id, null, external);
                if (!marked) return false;
                await refresh();
                return true;
              },
              onAddDependency: deps.add,
              onRemoveDependency: deps.remove,
              connectionsLoaded: hostData.connectionsLoaded,
              onReload: (id, force) => void hostData.reload(id, force),
            }}
          />
        </Suspense>
      )}
      {hostList && services.length > 0 && (
        <Suspense fallback={<ServicesSkeleton label={t('common.loading')} list={list} />}>
          <HostView
            services={services}
            connections={hostData.connections}
            inventories={hostData.inventories}
            statuses={statuses}
            blockedIds={blockedIds}
            onEdit={(service) => navigate(`/manage/services/${service.id}/edit`)}
            notes={dependencyNotes}
            pageName={pageName}
            problemsFirst={problemsFirst}
            nodeFilter={nodeFilter}
            onClearFilter={() => setNodeFilter(null)}
          />
        </Suspense>
      )}
    </>
  );
}
