import type { getWidgetUI } from '@/lib/widget-ui';
import type { PageRow } from '@/features/workspace/home-pages/use-pages';
import { GenericPreview } from './generic-widget-preview';
import type { WidgetDraft } from './page-widget-dialog';
import { useWidgetMonitoring } from './use-widget-monitoring';

type Entry = NonNullable<ReturnType<typeof getWidgetUI>>;

/** How the widget will look with the options being set, while they are set. */
export function WidgetDialogPreview({
  draft,
  entry,
  parsedConfig,
  groups,
  pages,
}: {
  draft: WidgetDraft;
  entry: Entry;
  parsedConfig: unknown;
  groups?: { name: string; pageId: number | null }[];
  pages: PageRow[];
}) {
  const Preview = entry.Preview;
  const monitoring = useWidgetMonitoring(
    !Preview && parsedConfig !== null && parsedConfig !== undefined && entry.monitoringQuery
      ? entry.monitoringQuery(parsedConfig)
      : null,
  );
  if (Preview) return <Preview config={draft.config} name={draft.name} />;
  if (!entry.View) return null;
  return (
    <GenericPreview
      type={draft.type}
      entry={entry}
      parsedConfig={parsedConfig}
      connectionId={draft.connectionId}
      name={draft.name}
      wide={draft.size === 'wide'}
      groups={groups}
      pages={pages}
      monitoring={monitoring}
    />
  );
}
