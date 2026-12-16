import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@homora/ui/sheet';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { formatDateTime, t } from '@/i18n';
import type { Connection } from './connections/index';
import { ResourceDiscovery } from './resource-discovery';
import { ResourceFilters } from './resource-filters';
import { ResourceInventoryState } from './resource-inventory-state';
import { ResourceLinkDialog } from './resource-link-dialog';
import { ResourceTable } from './resource-table';
import { useResourceInventoryView } from './use-resource-inventory-view';

type Props = { connection: Connection | null; onClose: () => void };

/**
 * Inventory of a integration connection: applications and services the token can read, with the state
 * the integration reports (separate from Homora's HTTP monitor). Cards can be linked or created from here.
 */
export function ResourceInventoryPanel({ connection, onClose }: Props) {
  return (
    <Sheet open={connection !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-4xl">
        {connection && <ResourcesBody connection={connection} />}
      </SheetContent>
    </Sheet>
  );
}

function ResourcesBody({ connection }: { connection: Connection }) {
  const view = useResourceInventoryView(connection);
  const { inventory, links, cards, groups, refreshing, refresh, reloadSide, query, type, state } =
    view;
  const { selected, setSelected, linking, setLinking, creating, setCreating, error } = view;
  const { resources, visible, chosen, unlink } = view;

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t('resources.resourcesTitle', { name: connection.name })}</SheetTitle>
        <SheetDescription>{t('resources.resourcesBody')}</SheetDescription>
      </SheetHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4">
        <ResourceFilters
          query={query}
          type={type}
          state={state}
          refreshing={refreshing}
          onQuery={view.setQuery}
          onType={view.setType}
          onState={view.setState}
          onRefresh={() => void refresh()}
        />
        {inventory.status === 'ready' && (
          <p className="text-xs text-muted-foreground">
            {t('resources.lastUpdate', {
              time: inventory.checkedAt
                ? formatDateTime(inventory.checkedAt)
                : t('connections.notReported'),
            })}{' '}
            · {t('resources.scopeNote')}
          </p>
        )}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <ResourceInventoryState
          inventory={inventory}
          total={resources.length}
          shown={visible.length}
          onRetry={() => void refresh()}
        />
        {inventory.status === 'ready' && visible.length > 0 && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">
                {t('resources.selected', { count: chosen.length })}
              </span>
              <Button
                type="button"
                disabled={chosen.length === 0}
                onClick={() => setCreating(chosen)}
              >
                {t('resources.createSelected', { count: chosen.length })}
              </Button>
            </div>
            <ResourceTable
              connectionId={connection.id}
              resources={visible}
              selected={selected}
              cards={cards}
              links={links}
              onSelect={(uuid, checked) =>
                setSelected((current) => {
                  const next = new Set(current);
                  if (checked) next.add(uuid);
                  else next.delete(uuid);
                  return next;
                })
              }
              onSelectVisible={(checked) =>
                setSelected(checked ? new Set(visible.map((item) => item.uuid)) : new Set())
              }
              onLink={setLinking}
              onCreate={(resource) => setCreating([resource])}
              onUnlink={(resource) => void unlink(resource)}
            />
          </>
        )}
      </div>
      {linking && (
        <ResourceLinkDialog
          connectionId={connection.id}
          resource={linking}
          cards={cards}
          links={links}
          onClose={() => setLinking(null)}
          onDone={() => void reloadSide()}
        />
      )}
      {creating && (
        <ResourceDiscovery
          connectionId={connection.id}
          integrationType={connection.type}
          resources={creating}
          cards={cards}
          groups={groups}
          links={links}
          onClose={() => setCreating(null)}
          onDone={() => {
            setSelected(new Set());
            void reloadSide();
          }}
        />
      )}
    </>
  );
}
