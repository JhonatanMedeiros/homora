import { useEffect, useState } from 'react';
import { Cable } from 'lucide-react';
import { cn } from '@homora/ui/lib/utils';
import { Skeleton } from '@homora/ui/skeleton';
import type { MonitoringConnectivity } from '../../../monitoring.js';
import { useWidgetHost, shownFields } from '../../../ui/host.js';
import type { WidgetUI } from '../../../ui/types.js';
import { widgetNetworkConnectivityWidget } from '../definition.js';

const REFRESH_MS = 60_000;

function useConnectivity() {
  const { monitoring } = useWidgetHost();
  const read = monitoring?.readConnectivity;
  const [state, setState] = useState<{ data: MonitoringConnectivity | null; failed: boolean }>({
    data: null,
    failed: false,
  });
  useEffect(() => {
    if (!read) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const data = await read(controller.signal);
        if (!controller.signal.aborted) setState({ data, failed: false });
      } catch {
        // The last reading stays on screen, marked as old.
        if (!controller.signal.aborted) setState((old) => ({ ...old, failed: true }));
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [read]);
  return { ...state, unavailable: !read };
}

const dot: Record<string, string> = {
  ok: 'bg-success',
  degraded: 'bg-warning',
  down: 'bg-destructive',
  maintenance: 'bg-info',
};

function View({ config }: { config: unknown }) {
  const { t, dates } = useWidgetHost();
  const shows = shownFields(config);
  const checkedText = (at: number | null) =>
    at === null
      ? t('netConnectivity.never')
      : t('netConnectivity.checked', {
          time: dates.format(at, { dateStyle: 'short', timeStyle: 'short' }),
        });
  const { data, failed, unavailable } = useConnectivity();
  if (!data)
    return failed || unavailable ? (
      <p role="alert" className="text-sm">
        {t('netConnectivity.error')}
      </p>
    ) : (
      <div role="status" aria-label={t('netConnectivity.loading')} className="flex flex-col gap-2">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  return (
    <div className="flex min-w-0 flex-col gap-2 text-sm">
      {failed && <p role="alert">{t('netConnectivity.error')}</p>}
      {data.items.length === 0 ? (
        <p className="text-muted-foreground">{t('netConnectivity.empty')}</p>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {data.items.map((item) => (
              <li
                key={item.id}
                className="flex min-w-0 items-start justify-between gap-3 border-b pb-2 last:border-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="font-medium break-words">{item.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {[
                      shows('kind') ? t(`netConnectivity.${item.kind}`) : null,
                      shows('latency') && item.latencyMs !== null
                        ? t('netConnectivity.latency', { latency: item.latencyMs })
                        : null,
                      shows('checked') ? checkedText(item.lastAttempt) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'size-2 rounded-full',
                      item.stale
                        ? 'ring-[1.5px] ring-muted-foreground ring-inset'
                        : (dot[item.state] ?? 'ring-[1.5px] ring-muted-foreground ring-inset'),
                    )}
                  />
                  {t(`netConnectivity.${item.state}`)}
                  {item.stale ? ` · ${t('netConnectivity.stale')}` : null}
                </span>
              </li>
            ))}
          </ul>
          {data.total > data.items.length && (
            <p className="text-xs text-muted-foreground">
              {t('netConnectivity.more', { shown: data.items.length, total: data.total })}
            </p>
          )}
          <p className="text-xs text-muted-foreground">{t('netConnectivity.hint')}</p>
        </>
      )}
    </div>
  );
}

export const widgetUI: WidgetUI = {
  name: 'pageWidgets.widgetNetworkConnectivity',
  description: 'pageWidgets.widgetNetworkConnectivityDesc',
  category: 'monitoring',
  keywords: ['network', 'internet', 'connectivity', 'rede', 'conectividade'],
  defaultConfig: widgetNetworkConnectivityWidget.defaultConfig,
  parse: widgetNetworkConnectivityWidget.parseConfig,
  View: ({ config }) => <View config={config} />,
  Editor: () => null,
  Gallery: () => <Cable aria-hidden="true" />,
};
