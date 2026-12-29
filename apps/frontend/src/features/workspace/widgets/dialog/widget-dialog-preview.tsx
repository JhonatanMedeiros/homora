import type { getWidgetUI } from '@/lib/widget-ui';
import { ConnectionPreview } from '@/features/integrations/connections/index';
import { hiddenFieldsOf } from '../hidden-fields';
import type { PageRow } from '@/features/workspace/home-pages/index';
import { GenericPreview } from '../gallery/index';
import type { WidgetDraft } from './page-widget-dialog';
import { useWidgetMonitoring } from '../readings/index';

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
  /** Undefined for a connection widget, which has no screen of its own. */
  entry: Entry | undefined;
  parsedConfig: unknown;
  groups?: { name: string; pageId: number | null }[];
  pages: PageRow[];
}) {
  const Preview = entry?.Preview;
  const monitoring = useWidgetMonitoring(
    !Preview && parsedConfig !== null && parsedConfig !== undefined && entry?.monitoringQuery
      ? entry.monitoringQuery(parsedConfig)
      : null,
  );
  if (!entry)
    return draft.connectionId === null ? null : (
      <ConnectionPreview
        connectionId={draft.connectionId}
        type={draft.type}
        hidden={hiddenFieldsOf(draft.config)}
      />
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
