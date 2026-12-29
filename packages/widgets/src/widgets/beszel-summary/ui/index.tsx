import { useEffect, useState } from 'react';
import { Server } from 'lucide-react';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { useWidgetHost, shownFields } from '../../../ui/host.js';
import type { WidgetUI } from '../../../ui/types.js';
import { defaultConfig, widgetBeszelSummaryWidget, type Config } from '../definition.js';
import type { Counts, SummaryResult, WorstSystem } from '../source.js';

const countStates = ['up', 'down', 'paused', 'pending', 'stale'] as const;

function formatMetric(value: number | null): string {
  if (value === null) return '—';
  return `${Math.round(value * 10) / 10}%`;
}

function View({ config }: { config: Config }) {
  const { t, dates, connectionId, readSource } = useWidgetHost();
  const [reading, setReading] = useState<{
    connectionId: number;
    data: SummaryResult | null;
    error: boolean;
  } | null>(null);
  useEffect(() => {
    if (connectionId === null || connectionId === undefined || !readSource) return;
    let active = true;
    let controller: AbortController | undefined;
    const refresh = async () => {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      try {
        const data = await readSource<SummaryResult>(
          'beszel-summary',
          { connectionId },
          current.signal,
        );
        if (active && !current.signal.aborted) setReading({ connectionId, data, error: false });
      } catch {
        if (active && !current.signal.aborted)
          setReading({ connectionId, data: null, error: true });
      }
    };
    void refresh();
    const timer = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 60_000);
    return () => {
      active = false;
      controller?.abort();
      window.clearInterval(timer);
    };
  }, [connectionId, readSource]);
  if (connectionId === null || connectionId === undefined)
    return <p className="text-sm text-muted-foreground">{t('beszelSummary.connection')}</p>;
  if (!readSource || (reading?.connectionId === connectionId && reading.error))
    return (
      <p role="alert" className="text-sm text-destructive">
        {t('beszelSummary.error')}
      </p>
    );
  if (!reading || reading.connectionId !== connectionId || !reading.data)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {t('beszelSummary.loading')}
      </p>
    );
  const data = reading.data;
  const shows = shownFields(config);
  const rows = data.worst.slice(0, config.limit);
  const formatTime = (value: number | string) =>
    dates.format(value, { dateStyle: 'short', timeStyle: 'short' });
  const counts: { state: keyof Counts; count: number }[] = countStates.map((state) => ({
    state,
    count: data.counts[state],
  }));
  if (data.counts.unknown > 0) counts.push({ state: 'unknown', count: data.counts.unknown });
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {shows('updated') && (
        <p className="text-xs text-muted-foreground">
          {t('beszelSummary.updated', { time: formatTime(data.fetchedAt) })}
        </p>
      )}
      {data.stale && (
        <p role="status" className="text-xs text-muted-foreground">
          {t('beszelSummary.staleReading')}
        </p>
      )}
      <ul className="flex min-w-0 flex-wrap gap-x-3 gap-y-1">
        {(shows('counts') ? counts : []).map((item) => (
          <li key={item.state} className="min-w-0 text-sm">
            <span className="text-muted-foreground">{t(`beszelSummary.${item.state}`)}</span>{' '}
            <span className="font-medium tabular-nums">{item.count}</span>
          </li>
        ))}
      </ul>
      {data.total === 0 ? (
        <p className="text-sm text-muted-foreground">{t('beszelSummary.empty')}</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('beszelSummary.clear')}</p>
      ) : (
        <ul className="flex min-w-0 flex-col gap-2">
          {rows.map((row) => (
            <SystemRow key={row.id} row={row} formatTime={formatTime} shows={shows} />
          ))}
        </ul>
      )}
      {data.attention > rows.length && (
        <p className="text-xs text-muted-foreground">
          {t('beszelSummary.more', { shown: rows.length, attention: data.attention })}
        </p>
      )}
    </div>
  );
}

function SystemRow({
  row,
  formatTime,
  shows,
}: {
  row: WorstSystem;
  formatTime: (value: string) => string;
  shows: (field: string) => boolean;
}) {
  const { t } = useWidgetHost();
  return (
    <li className="flex min-w-0 flex-col gap-0.5 border-b pb-2 last:border-0 last:pb-0">
      <span className="flex min-w-0 items-baseline justify-between gap-2">
        <span className="min-w-0 break-words text-sm font-medium">{row.name}</span>
        <span className="shrink-0 text-xs font-medium">{t(`beszelSummary.${row.state}`)}</span>
      </span>
      <span className="flex min-w-0 flex-wrap gap-x-2 text-xs text-muted-foreground">
        {shows('cpu') && <span>{`${t('beszelSummary.cpu')} ${formatMetric(row.cpu)}`}</span>}
        {shows('memory') && (
          <span>{`${t('beszelSummary.memory')} ${formatMetric(row.memory)}`}</span>
        )}
        {shows('disk') && <span>{`${t('beszelSummary.disk')} ${formatMetric(row.disk)}`}</span>}
      </span>
      {shows('updated') && row.updated && (
        <time dateTime={row.updated} className="text-xs text-muted-foreground">
          {t('beszelSummary.systemUpdated', { time: formatTime(row.updated) })}
        </time>
      )}
    </li>
  );
}

function Editor({ config, onChange }: { config: Config; onChange: (config: Config) => void }) {
  const { t } = useWidgetHost();
  return (
    <Field>
      <FieldLabel htmlFor="beszel-summary-limit">{t('beszelSummary.limit')}</FieldLabel>
      <Input
        id="beszel-summary-limit"
        type="number"
        min={1}
        max={8}
        value={config.limit}
        onChange={(event) => onChange({ limit: event.target.valueAsNumber })}
      />
    </Field>
  );
}

export const widgetUI: WidgetUI = {
  name: 'pageWidgets.widgetBeszelSummary',
  description: 'pageWidgets.widgetBeszelSummaryDesc',
  category: 'monitoring',
  keywords: ['beszel', 'hosts', 'cpu', 'memory', 'disk'],
  defaultConfig,
  parse: widgetBeszelSummaryWidget.parseConfig,
  View: ({ config }) => <View config={config as Config} />,
  Editor: ({ config, onChange }) => (
    <Editor config={config as Config} onChange={onChange as (config: Config) => void} />
  ),
  Gallery: () => <Server aria-hidden="true" />,
  canSubmit: (config) => widgetBeszelSummaryWidget.parseConfig(config) !== null,
};
