import type { ReactNode } from 'react';
import type { HeartbeatInput } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@homora/ui/empty';
import { FormError } from '@/components/form-error';
import { SectionSkeleton } from '@/components/skeletons';
import { t, type MessageKey } from '@/i18n';
import { HeartbeatRow } from './heartbeat-row';
import type { useHeartbeatsController } from './use-heartbeats-controller';
import type { useHeartbeatQuery } from './use-heartbeat-query';

type Controller = ReturnType<typeof useHeartbeatsController>;

function localTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function starterTemplates(): { label: MessageKey; preset: HeartbeatInput }[] {
  const tz = localTimezone();
  return [
    {
      label: 'heartbeat.template.backup',
      preset: {
        name: t('heartbeat.template.backup.name'),
        isPublic: false,
        schedule: { kind: 'times', times: ['03:00'], timezone: tz },
        toleranceMs: 15 * 60_000,
        maxRuntimeMs: 60 * 60_000,
      },
    },
    {
      label: 'heartbeat.template.hourly',
      preset: {
        name: t('heartbeat.template.hourly.name'),
        isPublic: false,
        schedule: { kind: 'interval', intervalMs: 60 * 60_000, anchor: Date.now() },
        toleranceMs: 10 * 60_000,
        maxRuntimeMs: null,
      },
    },
    {
      label: 'heartbeat.template.weekly',
      preset: {
        name: t('heartbeat.template.weekly.name'),
        isPublic: false,
        schedule: { kind: 'cron', expression: '0 4 * * 0', timezone: tz },
        toleranceMs: 30 * 60_000,
        maxRuntimeMs: 4 * 60 * 60_000,
      },
    },
  ];
}

export function HeartbeatList({
  query,
  add,
  controller,
}: {
  query: ReturnType<typeof useHeartbeatQuery>;
  add: ReactNode;
  controller: Controller;
}) {
  return (
    <>
      <FormError>{query.isError ? t('heartbeat.loadFailed') : ''}</FormError>
      {query.isLoading && <SectionSkeleton label={t('common.loading')} />}
      {query.data &&
        (query.data.length === 0 ? (
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyTitle>{t('heartbeat.empty')}</EmptyTitle>
              <EmptyDescription>{t('heartbeat.emptyHint')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="flex flex-col items-center gap-3">
              {add}
              <div className="flex flex-col items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {t('heartbeat.templates.hint')}
                </span>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {starterTemplates().map((template) => (
                    <Button
                      key={template.label}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        controller.focus.remember();
                        controller.setEditing({ draft: null, preset: template.preset });
                      }}
                    >
                      {t(template.label)}
                    </Button>
                  ))}
                </div>
              </div>
            </EmptyContent>
          </Empty>
        ) : (
          <ul className="flex flex-col divide-y rounded-xl border bg-card">
            {query.data.map((heartbeat) => (
              <HeartbeatRow
                key={heartbeat.id}
                heartbeat={heartbeat}
                busy={controller.busy}
                onAction={controller.action}
              />
            ))}
          </ul>
        ))}
    </>
  );
}
