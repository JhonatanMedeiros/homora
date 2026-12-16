import { Tabs, TabsContent } from '@homora/ui/tabs';
import { t } from '@/i18n/index';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import { ConnectionDialog } from './connection-dialog';
import type { ConnectionFormState } from './connection-model';
import { ConnectionsList, ConnectionsTabBar, RemoveWidgetDialog } from './connections-parts';
import { ConnectionsSummary } from './connections-summary';
import { ResourceInventoryPanel } from '../resource-inventory';
import { useConnectionsPage } from './use-connections-page';
import { WidgetDialog } from '../widget-dialog';
import { WidgetsSection } from '../widgets-section';

export function Connections({ initialDraft }: { initialDraft?: ConnectionFormState | null } = {}) {
  const playground = isPlaygroundMode();
  const state = useConnectionsPage(initialDraft);
  const { items, widgets, tab, setTab, removingWidget, setRemovingWidget } = state;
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
