import { hiddenFieldsOf } from '../hidden-fields';
import { getWidget } from '@homora/widgets/registry';
import type { Connection, PageWidget } from '@homora/contracts';
import { widgetStats } from '@/features/integrations/connections/index';
import { readConnection } from '@/lib/connection-reading';
import type { CardWidgetState } from '../use-card-widgets';
import { getWidgetUI } from '@/lib/widget-ui';

type Ready = CardWidgetState & { status: 'ready' };

/** Which connection answer a widget reads: its data, or the resources inventory. */
const sourceOf = (widget: PageWidget) =>
  `${widget.connectionId}:${getWidget(widget.type)?.connectionData ?? 'data'}`;

/** Each connection is read once, however many widgets show it; a failure reads as null. */
async function readSources(connected: PageWidget[], signal: AbortSignal) {
  const results = new Map<string, unknown>();
  await Promise.all(
    [...new Set(connected.map((widget) => sourceOf(widget)))].map(async (key) => {
      const [id, endpoint] = key.split(':');
      try {
        const reading = await readConnection(
          Number(id),
          signal,
          endpoint === 'resources' ? 'resources' : 'data',
        );
        results.set(key, reading.data);
      } catch {
        results.set(key, null);
      }
    }),
  );
  return results;
}

function readingOf(
  item: PageWidget,
  data: unknown,
  connections: Connection[],
  lastGood: Record<number, Ready>,
): CardWidgetState {
  const widget = {
    id: item.id,
    integrationId: item.connectionId!,
    type: item.type,
    name:
      item.name ||
      connections.find((connection) => connection.id === item.connectionId)?.name ||
      item.type,
    serviceId: null,
    hiddenFields: hiddenFieldsOf(item.config),
  };
  let stats: ReturnType<typeof widgetStats> = null;
  try {
    if (data) stats = widgetStats(item.type, data);
  } catch {
    /* Isolate a broken presentation. */
  }
  const cached = lastGood[item.id];
  const good = cached?.widget.integrationId === item.connectionId ? cached : undefined;
  if (data && (stats || getWidgetUI(item.type))) {
    const fresh: Ready = {
      widget,
      status: 'ready',
      stats: stats ?? [],
      data,
      checkedAt: new Date().toISOString(),
    };
    lastGood[item.id] = fresh;
    return fresh;
  }
  // Integration-data widgets keep their last good reading, marked as old.
  if (!data && good && !getWidget(item.type)?.connectionData)
    return { ...good, widget, stale: true };
  return data ? { widget, status: 'invalid' } : { widget, status: 'error' };
}

/**
 * Reads what every connected widget shows. `lastGood` keeps each widget's last good reading, so a
 * failing connection shows old data marked as such. Null when the read was cancelled.
 */
export async function readPageWidgets(
  widgets: PageWidget[],
  connections: Connection[],
  lastGood: Record<number, Ready>,
  signal: AbortSignal,
): Promise<Record<number, CardWidgetState> | null> {
  const connected = widgets.filter(
    (widget) => widget.connectionId !== null && widget.version === 1,
  );
  const results = await readSources(connected, signal);
  if (signal.aborted) return null;
  return Object.fromEntries(
    connected.map((item) => [
      item.id,
      readingOf(item, results.get(sourceOf(item)), connections, lastGood),
    ]),
  );
}
