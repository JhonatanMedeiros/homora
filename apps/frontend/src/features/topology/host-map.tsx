import { HostPicker } from '@/features/topology/host-picker';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { HostMapDiagram } from '@/features/topology/host-map-diagram';
import { HostMapSelectionPanel } from '@/features/topology/host-map-selection-panel';
import { HostMapHeader } from '@/features/topology/host-map-header';
import { HostMapToolbar } from '@/features/topology/host-map-toolbar';
import { HostMapControls } from '@/features/topology/host-map-controls';
import { t } from '@/i18n';

import { useHostMapState } from './use-host-map-state';
import { hostMapView } from './host-map-view';
import type { Props } from './host-map-props';
import { UnlinkedActions } from './host-map-unlinked-actions';
import { impactText } from '@/features/topology/host-map-impact';

import { HostMapEditingBanner } from './host-map-editing-banner';
/**
 * Map of services by host. Nodes are containers, guests sit inside them, services are tiles. The
 * layout is automatic and deterministic, and the DOM (so keyboard focus) order equals the Host view
 * order, which stays the complete equivalent. Everything here is read-only toward the infrastructure:
 * the only writes are Homora's own host links and the "external" mark.
 */
export function HostMap(props: Props) {
  const base = useHostMapState(props);
  const { onListView, mobile, openAnyway, setOpenAnyway } = base;
  if (mobile && !openAnyway)
    return (
      <Alert>
        <AlertDescription className="flex flex-col gap-3">
          <p>{t('map.phoneNotice')}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="pointer-coarse:h-11" onClick={onListView}>
              {t('map.useList')}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="pointer-coarse:h-11"
              onClick={() => setOpenAnyway(true)}
            >
              {t('map.openAnyway')}
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    );
  const screen = hostMapView(base);
  const { edit, cardDetails, dependencies, services, connections, inventories, statuses } = screen;
  const { blockedIds, onRefresh, onHome, onChangeHost, onAddService, preferences } = screen;
  const { selection, setSelection, dragging, setDragging, dropOver, setDropOver, query } = screen;
  const { setQuery, filter, setFilter, setGroupBy, groupBy, arrangement, connectionsOn } = screen;
  const { setConnectionsOn, setOverrides, search, healthOf, editing, byGroup, view } = screen;
  const { layout, viewport, content, moved, zoom, setZoom, visible, fit, reset, panTo } = screen;
  const { pan, impactOf, selectedService, selectedGuest, selectedNode, canEdit, arranged } = screen;
  const { moves, problemIds, noteOf, panelService, nothingToShow } = screen;
  // Only the box of cards without a host offers to find and link their hosts.
  const unlinked = screen.canEdit ? (
    <UnlinkedActions
      suggestions={screen.suggestions}
      editing={screen.editing}
      services={screen.services}
    />
  ) : null;
  const { hasDependencies } = screen;
  return (
    <section
      aria-label={t('map.title')}
      data-homora="host-map"
      className="fixed inset-0 z-40 flex flex-col bg-background"
      onKeyDown={(event) => {
        const typing = (event.target as HTMLElement).closest('input, textarea');
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !typing) {
          event.preventDefault();
          arrangement.undo();
          return;
        }
        // An open menu handles its own Escape.
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        if (editing.picking === null) {
          setSelection(null);
        } else {
          editing.setPicking(null);
        }
      }}
    >
      <HostMapHeader
        connections={connections}
        onHome={onHome}
        onRefresh={onRefresh}
        onListView={onListView}
        onAddService={onAddService}
      />
      <HostMapToolbar
        ref={search}
        query={query}
        onQueryChange={setQuery}
        filter={filter}
        onFilterChange={setFilter}
        counts={view.counts}
        groupBy={groupBy}
        onGroupByChange={setGroupBy}
        connections={connectionsOn}
        onConnectionsChange={setConnectionsOn}
        collapseHealthy={preferences.collapseHealthy}
        onCollapseHealthyChange={(on) => {
          setOverrides(new Map());
          preferences.setCollapseHealthy(on);
        }}
        hasDependencies={hasDependencies}
      />
      <HostMapEditingBanner screen={screen} />
      <p role="status" className="px-3 text-xs empty:hidden">
        {editing.message}
      </p>
      <div className="relative min-h-0 flex-1">
        <div
          ref={viewport}
          role="region"
          aria-label={t(byGroup ? 'map.canvasGroup' : 'map.canvas')}
          tabIndex={0}
          onPointerDown={pan.onPointerDown}
          onPointerMove={pan.onPointerMove}
          onPointerUp={pan.endDrag}
          onPointerCancel={pan.endDrag}
          onClick={(event) => {
            // A click on the empty canvas closes the details; a pan or a click on a tile does not.
            if (moved.current) return;
            const target = event.target as HTMLElement;
            // Menus are portals: their clicks reach React here although they are not on the canvas.
            if (!event.currentTarget.contains(target)) return;
            if (target.closest('button, a, [data-map-grip]')) return;
            setSelection(null);
          }}
          className="absolute inset-0 cursor-grab overflow-auto bg-background bg-[radial-gradient(var(--border)_1px,transparent_1px)] bg-[size:22px_22px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {/* Extra room around an arranged map, to drag containers further out. */}
          <div className={cn('w-max min-w-full p-6 pb-28', arranged && 'pr-[40vw] pb-[40vh]')}>
            {nothingToShow && (
              <p
                role="status"
                className="mb-4 rounded-lg border bg-card p-3 text-sm text-muted-foreground"
              >
                {filter === 'problems' && view.counts.problems === 0
                  ? t('map.noProblems')
                  : t('map.noMatches', { query: query.trim() })}
              </p>
            )}
            <div ref={content} className={cn('w-fit', !arranged && 'mx-auto')}>
              <HostMapDiagram
                layout={layout}
                zoom={zoom}
                services={services}
                statuses={statuses}
                blockedIds={blockedIds}
                dependencies={dependencies}
                healthOf={healthOf}
                view={view}
                showConnections={connectionsOn && hasDependencies}
                selection={selection}
                picking={editing.picking}
                dragging={dragging}
                dropOver={dropOver}
                canEdit={canEdit}
                noteOf={noteOf}
                containerActions={(container) => (container.kind === 'unlinked' ? unlinked : null)}
                impactLabel={(service) => impactText(impactOf(service))}
                onSelect={setSelection}
                onPick={(service, dependsOnId) => void editing.pick(service, dependsOnId)}
                onLink={(service, host, guestName) => void editing.link(service, host, guestName)}
                onMarkExternal={(service) => void editing.markExternal(service, true)}
                onToggleGuest={(key, collapsed) =>
                  setOverrides((current) => new Map(current).set(key, collapsed))
                }
                onDragChange={setDragging}
                onDropOver={setDropOver}
                onDropLeave={(key) => setDropOver((current) => (current === key ? null : current))}
                onDropClear={() => setDropOver(null)}
                moves={moves}
                onStartPicking={editing.setPicking}
                onEdit={onChangeHost}
              />
            </div>
          </div>
        </div>
        <HostMapControls
          zoom={zoom}
          setZoom={setZoom}
          fit={fit}
          reset={reset}
          layout={layout}
          visible={visible}
          problemIds={problemIds}
          onPan={panTo}
          arrangement={mobile ? undefined : arrangement}
        />
        {selection && (selectedService || selectedGuest) && (
          <HostMapSelectionPanel
            service={panelService}
            impactServices={services}
            cardDetails={selectedService ? cardDetails?.(selectedService) : undefined}
            canEdit={canEdit}
            guest={selectedGuest}
            nodeName={selectedNode?.node.name}
            statuses={statuses}
            blockedIds={blockedIds}
            healthOf={healthOf}
            onClose={() => setSelection(null)}
            onSelectService={(id) => setSelection({ kind: 'service', id })}
            hostEditor={
              selectedService && canEdit && edit ? (
                <HostPicker
                  value={selectedService.host ?? null}
                  onChange={(host) => {
                    void editing.link(selectedService, host, editing.guestName(host));
                  }}
                  connections={connections}
                  connectionsLoaded={edit.connectionsLoaded}
                  inventories={inventories}
                  onReload={edit.onReload}
                />
              ) : null
            }
          />
        )}
      </div>
    </section>
  );
}
