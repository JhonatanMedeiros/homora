import type { ReactNode } from 'react';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n/index';
import { HostMapControls } from '../map-controls/index';
import { HostMapDiagram } from './host-map-diagram';
import { impactText, type HostMapScreen } from '../map-state/index';
import { HostMapSelectionPanel } from '../map-panels/index';
import { HostPicker } from '../host-picker/index';

/** The pannable canvas with the diagram, its zoom controls and the panel of the selection. */
export function HostMapCanvas({
  screen,
  mobile,
  unlinked,
  onChangeHost,
}: {
  screen: HostMapScreen;
  mobile: boolean;
  /** What the box of services without a host offers. */
  unlinked: ReactNode;
  onChangeHost: HostMapScreen['onChangeHost'];
}) {
  const { edit, cardDetails, dependencies, services, connections, inventories, statuses } = screen;
  const { blockedIds, selection, setSelection, dragging, setDragging, dropOver, setDropOver } =
    screen;
  const { query, filter, arrangement, connectionsOn, setOverrides, healthOf, editing } = screen;
  const { byGroup, view, layout, viewport, content, moved, zoom, setZoom, fit, reset, panTo } =
    screen;
  const { visible, pan, impactOf, selectedService, selectedGuest, selectedNode, canEdit } = screen;
  const { arranged, moves, problemIds, noteOf, panelService, nothingToShow, hasDependencies } =
    screen;
  return (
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
            <div
              role="status"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-sm text-muted-foreground"
            >
              <span>
                {filter === 'problems' && view.counts.problems === 0
                  ? t('map.noProblems')
                  : t('map.noMatches', { query: query.trim() })}
              </span>
              {(query.trim().length > 0 || filter !== 'all') && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    screen.setQuery('');
                    screen.setFilter('all');
                  }}
                >
                  {t('map.clearFilters')}
                </Button>
              )}
            </div>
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
  );
}
