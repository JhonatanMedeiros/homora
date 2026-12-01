import { getWidget } from '@homora/widgets/registry';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { widgetStats, type Connection } from '@/features/connections/connection-model';
import type { CardWidgetState } from './use-card-widgets';
import { t } from '@/i18n';
import { getWidgetUI } from './widget-ui-registry';
import { listOf, objectOf, readJson } from '@/lib/response';

export type PageWidget = {
  id: number;
  pageId: number;
  type: string;
  name: string;
  config: unknown;
  connectionId: number | null;
  position: number;
  version: number;
  size: 'normal' | 'wide';
};

/** Widgets to add and remove that an editor has not saved yet. */
export type PendingWidgets = { add: PageWidget[]; remove: number[] };

export function usePageWidgetData(pageId: number, pending?: PendingWidgets) {
  const [saved, setWidgets] = useState<PageWidget[]>([]);
  const add = pending?.add;
  const remove = pending?.remove;
  /** The widgets as they will be once the pending edit is saved. */
  const widgets = useMemo(
    () =>
      add || remove
        ? [...saved.filter((item) => !remove?.includes(item.id)), ...(add ?? [])]
        : saved,
    [saved, add, remove],
  );
  const [connections, setConnections] = useState<Connection[]>([]);
  const [readings, setReadings] = useState<Record<number, CardWidgetState>>({});
  /** Last good reading of each widget, so a failing connection shows old data marked as such. */
  const lastGood = useRef<Record<number, CardWidgetState & { status: 'ready' }>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  /** The widgets of the page could not be read, so what is shown may be missing some. */
  const [loadFailed, setLoadFailed] = useState(false);
  const reload = useCallback(async () => {
    const response = await fetch('/api/page-widgets');
    if (!response.ok) throw new Error();
    setWidgets(await readJson(response, listOf(objectOf<PageWidget>({ id: 'number' }))));
    setLoadFailed(false);
  }, []);
  useEffect(() => {
    let active = true;
    void Promise.all([
      // Initial load synchronizes this view with the server.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      reload(),
      fetch('/api/connections').then((response) => (response.ok ? response.json() : [])),
    ])
      .then(([, rows]) => {
        if (active) setConnections(rows as Connection[]);
      })
      .catch(() => {
        if (!active) return;
        setError(t('pageWidgets.loadFailed'));
        setLoadFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reload]);
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    const cycle = async () => {
      const connected = widgets.filter(
        (widget) => widget.connectionId !== null && widget.version === 1,
      );
      const results = new Map<string, unknown>();
      await Promise.all(
        [
          ...new Set(
            connected.map(
              (widget) =>
                `${widget.connectionId}:${getWidget(widget.type)?.connectionData ?? 'data'}`,
            ),
          ),
        ].map(async (key) => {
          const [id, endpoint] = key.split(':');
          try {
            const response = await fetch(`/api/connections/${id}/${endpoint}`, {
              signal: controller.signal,
            });
            if (!response.ok) throw new Error();
            results.set(key, (await readJson(response, objectOf<{ data: unknown }>())).data);
          } catch {
            results.set(key, null);
          }
        }),
      );
      if (controller.signal.aborted) return;
      const next: Record<number, CardWidgetState> = {};
      for (const item of connected) {
        const widget = {
          id: item.id,
          integrationId: item.connectionId!,
          type: item.type,
          name:
            item.name ||
            connections.find((connection) => connection.id === item.connectionId)?.name ||
            item.type,
          serviceId: null,
        };
        const data = results.get(
          `${item.connectionId}:${getWidget(item.type)?.connectionData ?? 'data'}`,
        );
        let stats: ReturnType<typeof widgetStats> = null;
        try {
          if (data) stats = widgetStats(item.type, data);
        } catch {
          /* Isolate a broken presentation. */
        }
        const cached = lastGood.current[item.id];
        const good = cached?.widget.integrationId === item.connectionId ? cached : undefined;
        if (data && (stats || getWidgetUI(item.type))) {
          const fresh = {
            widget,
            status: 'ready' as const,
            stats: stats ?? [],
            data,
            checkedAt: new Date().toISOString(),
          };
          lastGood.current[item.id] = fresh;
          next[item.id] = fresh;
        } else if (!data && good && !getWidget(item.type)?.connectionData) {
          next[item.id] = { ...good, widget, stale: true };
        } else {
          next[item.id] = data ? { widget, status: 'invalid' } : { widget, status: 'error' };
        }
      }
      setReadings(next);
      timer = window.setTimeout(() => void cycle(), 60_000);
    };
    void cycle();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [widgets, connections]);
  const current = widgets.filter((item) => item.pageId === pageId);
  async function change(url: string, method: string, body?: unknown) {
    if (busy) return false;
    setBusy(true);
    try {
      const response = await fetch(url, {
        method,
        ...(body === undefined
          ? {}
          : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
      });
      if (!response.ok) throw new Error();
      await reload();
      setError('');
      return true;
    } catch {
      setError(t('pageWidgets.failed'));
      return false;
    } finally {
      setBusy(false);
    }
  }
  /** Moves a widget among the ones a view lists; the others of the page keep their places. */
  const reorder = (id: number, to: number, listed = current.map((entry) => entry.id)) => {
    const moved = [...listed];
    const from = moved.indexOf(id);
    if (from < 0 || to < 0 || to >= moved.length || from === to) return;
    moved.splice(to, 0, ...moved.splice(from, 1));
    let next = 0;
    const ids = current.map((entry) => (listed.includes(entry.id) ? moved[next++]! : entry.id));
    // Show the new order at once; the request below reloads the stored one.
    setWidgets((rows) => {
      const slots = rows.flatMap((row, i) => (row.pageId === pageId ? [i] : []));
      const next = [...rows];
      ids.forEach((widgetId, i) => {
        next[slots[i]!] = rows.find((row) => row.id === widgetId)!;
      });
      return next;
    });
    void change('/api/page-widgets/order', 'PUT', { pageId, ids }).then((ok) => {
      if (!ok) void reload();
    });
  };
  return {
    saved,
    widgets,
    connections,
    readings,
    error,
    busy,
    loading,
    loadFailed,
    change,
    reorder,
    reload,
  };
}
