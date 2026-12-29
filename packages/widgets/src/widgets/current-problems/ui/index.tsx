import { CheckCircle2, ListChecks } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@homora/ui/empty';
import { Skeleton } from '@homora/ui/skeleton';
import { monitoringReasonKey } from '../../../monitoring-reason.js';
import {
  useWidgetHost,
  type MonitoringProblemsReading,
  shownFields,
  showAllFields,
} from '../../../ui/host.js';
import type { WidgetUI } from '../../../ui/types.js';
import { useProblemsReading } from './use-reading.js';
import { widgetProblemsWidget, type ProblemsConfig } from '../definition.js';
import { Editor } from './editor.js';

function relativeTime(instant: number | null, now: number, locale: string, fallback: string) {
  if (instant === null) return fallback;
  const seconds = Math.max(0, Math.floor((now - instant) / 1000));
  const [amount, unit] =
    seconds >= 86400
      ? ([Math.floor(seconds / 86400), 'day'] as const)
      : seconds >= 3600
        ? ([Math.floor(seconds / 3600), 'hour'] as const)
        : seconds >= 60
          ? ([Math.floor(seconds / 60), 'minute'] as const)
          : ([seconds, 'second'] as const);
  return new Intl.RelativeTimeFormat(locale, { numeric: 'always' }).format(-amount, unit);
}

export function ProblemsView({ config }: { config: ProblemsConfig }) {
  const { monitoring } = useWidgetHost();
  const reading = useProblemsReading(config, monitoring?.readProblems);
  return <ProblemsContent reading={reading} shows={shownFields(config)} />;
}

type Problem = Extract<MonitoringProblemsReading, { status: 'ready' }>['data']['items'][number];
function describeProblem(
  item: Problem,
  now: number,
  t: ReturnType<typeof useWidgetHost>['t'],
  locale: string,
) {
  const state = t(item.state === 'down' ? 'problems.offline' : 'problems.degraded');
  const relative = relativeTime(item.since, now, locale, t('problems.now'));
  const time =
    item.state === 'degraded' && item.since !== null
      ? t('problems.observed', { time: relative })
      : relative;
  const reason =
    item.state === 'degraded'
      ? t('problems.latency', {
          latency: new Intl.NumberFormat(locale).format(item.latencyMs ?? 0),
        })
      : t(monitoringReasonKey(item.reason, item.httpStatus), {
          code: item.httpStatus ?? 0,
        });
  return { state, time, reason };
}
function ProblemRow({ item, now, lastCheck }: { item: Problem; now: number; lastCheck: boolean }) {
  const { t, locale, openMonitor } = useWidgetHost();
  const { state, time, reason } = describeProblem(item, now, t, locale);
  return (
    <li>
      <Button
        type="button"
        variant="ghost"
        className="h-auto min-h-11 w-full justify-start whitespace-normal px-1 py-2 text-left"
        aria-label={t(
          item.isHeartbeat
            ? 'problems.openHeartbeat'
            : item.isService
              ? 'problems.open'
              : 'problems.openProbe',
          {
            name: item.name,
            state,
            time,
          },
        )}
        onClick={() =>
          item.isHeartbeat
            ? openMonitor?.(item.id, item.isService, true)
            : openMonitor?.(item.id, item.isService)
        }
      >
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="break-words font-medium">{item.name}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {state} · {reason} · {time}
          </span>
          {lastCheck && item.stale && item.lastAttempt !== null && (
            <span className="text-xs font-normal text-muted-foreground">
              {t('problems.lastCheck', {
                time: relativeTime(item.lastAttempt, now, locale, t('problems.now')),
              })}
            </span>
          )}
        </span>
      </Button>
    </li>
  );
}

export function ProblemsContent({
  reading,
  shows = showAllFields,
}: {
  reading: MonitoringProblemsReading;
  shows?: (field: string) => boolean;
}) {
  const { t, locale } = useWidgetHost();
  if (reading.status === 'loading')
    return (
      <div role="status" aria-busy="true">
        <span className="sr-only">{t('problems.loading')}</span>
        <div aria-hidden="true" className="flex flex-col gap-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="flex flex-col gap-2 py-1">
              <Skeleton className="h-4 w-2/3 motion-reduce:animate-none" />
              <Skeleton className="h-3 w-4/5 motion-reduce:animate-none" />
            </div>
          ))}
        </div>
      </div>
    );
  if (reading.status === 'error')
    return (
      <p role="alert" className="text-sm text-destructive">
        {t('problems.error')}
      </p>
    );
  const { data, now, stale } = reading;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {stale && (
        <p role="status" className="text-xs text-muted-foreground">
          {t('problems.stale', {
            time: relativeTime(data.generatedAt, now, locale, t('problems.now')),
          })}
        </p>
      )}
      {data.items.length === 0 ? (
        <Empty className="gap-2 p-3 md:p-3">
          <EmptyHeader>
            <EmptyMedia>
              <CheckCircle2 aria-hidden="true" className="size-5 text-success" />
            </EmptyMedia>
            <EmptyTitle className="text-sm">{t('problems.empty')}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex flex-col divide-y">
          {data.items.map((item) => (
            <ProblemRow key={item.id} item={item} now={now} lastCheck={shows('lastCheck')} />
          ))}
        </ul>
      )}
      {data.total > data.items.length && (
        <p className="text-xs text-muted-foreground">
          {t('problems.showing', { shown: data.items.length, total: data.total })}
        </p>
      )}
      {shows('unmeasured') && data.unmeasured > 0 && (
        <p className="text-xs text-muted-foreground">
          {t('problems.unmeasured', { count: data.unmeasured })}
        </p>
      )}
    </div>
  );
}

export const widgetUI: WidgetUI = {
  name: 'pageWidgets.widgetProblems',
  description: 'pageWidgets.widgetProblemsDesc',
  category: 'monitoring',
  keywords: ['alerts', 'down', 'issues', 'alertas', 'problemas', 'falhas'],
  defaultConfig: widgetProblemsWidget.defaultConfig,
  parse: widgetProblemsWidget.parseConfig,
  View: ({ config }) => <ProblemsView config={config as ProblemsConfig} />,
  Editor: ({ config, onChange }) => (
    <Editor config={config as ProblemsConfig} onChange={onChange} />
  ),
  Gallery: () => <ListChecks aria-hidden="true" />,
};
