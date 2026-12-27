import { Tabs, TabsContent } from '@homora/ui/tabs';
import { focusLinkedRow, useLinkedItem } from '@/hooks/use-linked-item';
import { t } from '@/i18n/index';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import {
  ConnectionDialog,
  type ConnectionFormState,
  ConnectionsList,
  ConnectionsSummary,
  ConnectionsTabBar,
  RemoveWidgetDialog,
} from './connections/index';
import { ResourceInventoryPanel } from './resource-inventory';
import { useConnectionsPage } from './use-connections-page';
import { WidgetDialog } from './widget-dialog';
import { WidgetsSection } from './widgets-section';

export function Connections({
  initialDraft,
  onConnected,
}: {
  initialDraft?: ConnectionFormState | null;
  /** Called with a new connection saved, and tested when asked, instead of opening its details. */
  onConnected?: () => void | Promise<void>;
} = {}) {
  const playground = isPlaygroundMode();
  const state = useConnectionsPage(initialDraft, onConnected);
  const { items, widgets, tab, setTab, removingWidget, setRemovingWidget } = state;
  useLinkedItem(items !== null, (id) => {
    const item = items?.find((entry) => String(entry.id) === id);
    if (!item) return;
    setTab('connections');
    // The Playground has no details to open.
    if (playground) focusLinkedRow(`[data-connection="${id}"] button`);
    else state.select(item);
  });
  return (
    <section aria-label={t('connections.title')} className="flex flex-col gap-4">
      {items && <ConnectionsSummary items={items} widgets={widgets} />}
      <Tabs value={tab} onValueChange={(value) => setTab(value as typeof tab)}>
        <ConnectionsTabBar
          tab={tab}
          connections={items?.length ?? null}
          widgets={widgets.length}
          onAdd={state.startAdding}
        />
        <TabsContent value="connections" className="flex flex-col gap-4">
          <ConnectionsList
            items={items}
            loadFailed={state.loadFailed}
            onRetry={() => {
              state.setLoadFailed(false);
              state.setMessage('');
              void state.load().catch(() => {
                state.setLoadFailed(true);
                state.setMessage(t('connections.loadFailed'));
              });
            }}
            onOpen={playground ? () => {} : state.select}
          />
        </TabsContent>
        <TabsContent value="widgets">
          <WidgetsSection
            items={items}
            widgets={widgets}
            busy={state.busy}
            cards={state.cards}
            widgetResult={state.widgetResult}
            onNew={state.newWidget}
            onEdit={state.editWidget}
            onQuery={(widget) => void state.queryWidget(widget)}
            onRemove={setRemovingWidget}
          />
        </TabsContent>
      </Tabs>
      {state.message && !state.form && (
        <p role="status" className="rounded-md bg-muted px-3 py-2 text-sm font-medium">
          {state.message}
        </p>
      )}
      {!playground && <ConnectionDialog state={state} />}
      <WidgetDialog
        form={state.widgetForm}
        items={items ?? []}
        cards={state.cards}
        busy={state.busy}
        onChange={state.setWidgetForm}
        onSubmit={(event) => void state.saveWidget(event)}
        onClose={() => state.setWidgetForm(null)}
      />
      <ResourceInventoryPanel
        connection={state.resourcesOf}
        onClose={() => state.setResourcesOf(null)}
      />
      <RemoveWidgetDialog
        widget={removingWidget}
        onClose={() => setRemovingWidget(null)}
        onRemove={(widget) => void state.removeWidget(widget)}
      />
    </section>
  );
}
