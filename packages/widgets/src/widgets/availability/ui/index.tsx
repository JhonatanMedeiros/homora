import { AlertCircle, Gauge } from 'lucide-react';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@homora/ui/empty';
import { Skeleton } from '@homora/ui/skeleton';
import { cn } from '@homora/ui/lib/utils';
import type { MonitoringState } from '../../../monitoring-state.js';
import { useWidgetHost, shownFields } from '../../../ui/host.js';
import type { WidgetUI } from '../../../ui/types.js';
import {
  availabilityStateKey,
  defaultAvailabilityConfig,
  formatAvailabilityPct,
  widgetAvailabilityWidget,
  type AvailabilityConfig,
} from '../definition.js';
import { useAvailabilityReading, type AvailabilityReading } from './use-reading.js';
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

function stateBadgeVariant(state: MonitoringState) {
  if (state === 'down') return 'destructive' as const;
  if (state === 'degraded' || state === 'maintenance' || state === 'blocked') {
    return 'secondary' as const;
  }
  return 'outline' as const;
}

function bucketClass(status: 'up' | 'down' | 'partial' | 'unknown'): string {
  switch (status) {
    case 'up':
      return 'bg-success';
    case 'partial':
      return 'bg-warning';
    case 'down':
      return 'bg-destructive';
    case 'unknown':
      return 'bg-muted-foreground/20';
  }
}

export function AvailabilityView({ config }: { config: AvailabilityConfig }) {
  const { monitoring } = useWidgetHost();
  const reading = useAvailabilityReading(config, monitoring?.readAvailability);
  return <AvailabilityContent config={config} reading={reading} />;
}

export function AvailabilityContent({
  config,
  reading,
}: {
  config: AvailabilityConfig;
  reading: AvailabilityReading;
}) {
  const { t, locale, openMonitor, wide } = useWidgetHost();

  if (reading.status === 'unconfigured') {
    return <p className="text-sm text-muted-foreground">{t('availabilityWidget.unconfigured')}</p>;
  }

  if (reading.status === 'loading') {
    return (
      <div role="status" aria-busy="true">
        <span className="sr-only">{t('availabilityWidget.loading')}</span>
        <div aria-hidden="true" className="flex flex-col gap-2.5">
          <Skeleton className="h-5 w-1/2 motion-reduce:animate-none" />
          <Skeleton className="h-5 w-full motion-reduce:animate-none" />
          <Skeleton className="h-3 w-2/3 motion-reduce:animate-none" />
        </div>
      </div>
    );
  }

  if (reading.status === 'error') {
    return (
      <p role="alert" className="text-sm text-destructive">
        {t('availabilityWidget.error')}
      </p>
    );
  }

  const { data, now, stale } = reading;
  const shows = shownFields(config);
  const target = data.target;

  if (!target) {
    return (
      <div className="flex min-w-0 flex-col gap-2">
        {stale && (
          <p role="status" className="text-xs text-muted-foreground">
            {t('availabilityWidget.stale', {
              time: relativeTime(data.generatedAt, now, locale, t('availabilityWidget.now')),
            })}
          </p>
        )}
        <Empty className="gap-2 p-3 md:p-3">
          <EmptyHeader>
            <EmptyMedia>
              <AlertCircle aria-hidden="true" className="size-5 text-muted-foreground" />
            </EmptyMedia>
            <EmptyTitle className="text-sm">
              {t('availabilityWidget.missingTarget', { name: config.target })}
            </EmptyTitle>
            <EmptyDescription className="text-xs">
              {t('availabilityWidget.missingTargetHint')}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  const counted = target.upChecks + target.downChecks;
  const pctText = formatAvailabilityPct(target.uptimePct, locale);
  const rangeLabel = t(`availabilityWidget.range.${data.range}`);
  const numberFormat = new Intl.NumberFormat(locale);
  const barLabel = t('availabilityWidget.barLabel', {
    name: target.name,
    range: rangeLabel,
    pct: pctText ?? t('availabilityWidget.insufficientData'),
    up: numberFormat.format(target.upChecks),
    down: numberFormat.format(target.downChecks),
  });

  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      {(stale || target.stale) && (
        <p role="status" className="text-xs text-muted-foreground">
          {stale
            ? t('availabilityWidget.stale', {
                time: relativeTime(data.generatedAt, now, locale, t('availabilityWidget.now')),
              })
            : t('availabilityWidget.staleCheck', {
                time: relativeTime(target.lastAttempt, now, locale, t('availabilityWidget.now')),
              })}
        </p>
      )}

      <div className={cn('flex min-w-0 gap-2', wide ? 'items-center justify-between' : 'flex-col')}>
        <Button
          type="button"
          variant="ghost"
          disabled={!openMonitor}
          onClick={() =>
            target.isHeartbeat
              ? openMonitor?.(target.id, target.isService, true)
              : openMonitor?.(target.id, target.isService)
          }
          aria-label={t(
            target.isHeartbeat
              ? 'availabilityWidget.openHeartbeat'
              : target.isService
                ? 'availabilityWidget.openService'
                : 'availabilityWidget.openProbe',
            { name: target.name },
          )}
          className="h-auto min-h-11 justify-start whitespace-normal px-1 py-1 text-left"
        >
          <span className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="break-words font-medium">{target.name}</span>
            <Badge variant="outline">
              {t(
                target.isHeartbeat
                  ? 'availabilityWidget.kind.heartbeat'
                  : target.isService
                    ? 'availabilityWidget.kind.service'
                    : 'availabilityWidget.kind.probe',
              )}
            </Badge>
            <Badge variant={stateBadgeVariant(target.state)}>
              {t(availabilityStateKey(target.state))}
            </Badge>
          </span>
        </Button>

        <div
          className={cn(
            'flex items-baseline gap-2',
            wide ? 'shrink-0 text-right' : 'justify-between',
          )}
        >
          {target.isHeartbeat ? null : pctText === null ? (
            <span className="text-sm font-medium text-muted-foreground">
              {t('availabilityWidget.insufficientData')}
            </span>
          ) : (
            <span className="text-2xl font-semibold tabular-nums tracking-tight">{pctText}</span>
          )}
          {!target.isHeartbeat && (
            <span className="text-xs text-muted-foreground">{rangeLabel}</span>
          )}
        </div>
      </div>

      {target.isHeartbeat ? (
        shows('note') && (
          <p className="text-xs text-muted-foreground">{t('availabilityWidget.passive')}</p>
        )
      ) : (
        <>
          {shows('bars') && (
            <div
              role="img"
              aria-label={barLabel}
              className={cn(
                'flex w-full items-stretch gap-px overflow-hidden rounded-sm',
                wide ? 'h-7' : 'h-5',
              )}
            >
              {target.buckets.map((bucket) => (
                <span
                  key={bucket.start}
                  className={cn('min-w-[2px] flex-1 rounded-xs', bucketClass(bucket.status))}
                />
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {pctText === null ? (
              <span>
                {t('availabilityWidget.insufficientDataDetail', {
                  counted: numberFormat.format(counted),
                  min: numberFormat.format(target.minChecks),
                })}
              </span>
            ) : shows('note') ? (
              <span>
                {t('availabilityWidget.checksSummary', {
                  up: numberFormat.format(target.upChecks),
                  down: numberFormat.format(target.downChecks),
                })}
              </span>
            ) : null}
            {shows('note') && target.unknownChecks > 0 && (
              <span>
                {t('availabilityWidget.excludedChecks', {
                  count: numberFormat.format(target.unknownChecks),
                })}
              </span>
            )}
          </div>
        </>
      )}

      {target.reconfigured && (
        <p className="text-xs text-muted-foreground">{t('availabilityWidget.reconfigured')}</p>
      )}
    </div>
  );
}

export const widgetUI: WidgetUI = {
  name: 'pageWidgets.widgetAvailability',
  description: 'pageWidgets.widgetAvailabilityDesc',
  category: 'monitoring',
  keywords: [
    'availability',
    'uptime',
    'sla',
    'probe',
    'service',
    'disponibilidade',
    'sonda',
    'serviço',
  ],
  defaultConfig: defaultAvailabilityConfig,
  parse: widgetAvailabilityWidget.parseConfig,
  View: ({ config }) => <AvailabilityView config={config as AvailabilityConfig} />,
  Editor: ({ config, onChange }) => (
    <Editor config={config as AvailabilityConfig} onChange={onChange} />
  ),
  Gallery: () => <Gauge aria-hidden="true" />,
  canSubmit: (config) => !!widgetAvailabilityWidget.parseConfig(config),
};
