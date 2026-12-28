import { CalendarClock } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Empty, EmptyHeader, EmptyTitle } from '@homora/ui/empty';
import { Skeleton } from '@homora/ui/skeleton';
import { useWidgetHost, shownFields, showAllFields } from '../../../ui/host.js';
import type { WidgetUI } from '../../../ui/types.js';
import {
  defaultMaintenanceConfig,
  widgetMaintenanceScheduleWidget,
  type MaintenanceConfig,
} from '../definition.js';
import { useMaintenanceReading, type MaintenanceReading } from './use-reading.js';
import { Editor } from './editor.js';

export function MaintenanceView({ config }: { config: MaintenanceConfig }) {
  const { monitoring } = useWidgetHost();
  return (
    <MaintenanceContent
      reading={useMaintenanceReading(config, monitoring?.readMaintenance)}
      shows={shownFields(config)}
    />
  );
}
export function MaintenanceContent({
  reading,
  shows = showAllFields,
}: {
  reading: MaintenanceReading;
  shows?: (field: string) => boolean;
}) {
  const { t, dates, openMonitor } = useWidgetHost();
  if (reading.status === 'loading')
    return (
      <div role="status" aria-label={t('maintenance.loading')}>
        <Skeleton className="h-10 w-full motion-reduce:animate-none" />
      </div>
    );
  if (reading.status === 'error')
    return (
      <p role="alert" className="text-sm text-destructive">
        {t('maintenance.error')}
      </p>
    );
  const { data, stale } = reading;
  const format = (at: number) => dates.format(at, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {stale && (
        <p role="status" className="text-xs text-muted-foreground">
          {t('maintenance.stale', { time: format(data.generatedAt) })}
        </p>
      )}
      {shows('timezone') && data.items.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {t('maintenance.timezone', { zone: dates.zone() })}
        </p>
      )}
      {data.items.length === 0 ? (
        <Empty className="gap-2 p-3 md:p-3">
          <EmptyHeader>
            <EmptyTitle className="text-sm">{t('maintenance.empty')}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex flex-col divide-y">
          {data.items.map((item) => {
            const state = t(
              item.startsAt <= data.generatedAt ? 'maintenance.ongoing' : 'maintenance.scheduled',
            );
            const start = t('maintenance.start', { time: format(item.startsAt) });
            const end = t('maintenance.end', { time: format(item.endsAt) });
            const action = t(
              item.isHeartbeat
                ? 'maintenance.openHeartbeat'
                : item.hasService
                  ? 'maintenance.open'
                  : 'maintenance.openProbe',
            );
            return (
              <li key={item.id}>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={!openMonitor}
                  onClick={() =>
                    item.isHeartbeat
                      ? openMonitor?.(item.monitorId, item.hasService, true)
                      : openMonitor?.(item.monitorId, item.hasService)
                  }
                  aria-label={`${item.name}, ${item.hasService ? '' : `${t('maintenance.probe')}, `}${state}, ${start}, ${end}, ${action}`}
                  className="h-auto min-h-11 w-full justify-start whitespace-normal px-1 py-2 text-left"
                >
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="flex flex-wrap gap-x-2">
                      <span className="break-words font-medium">{item.name}</span>
                      <span>{state}</span>
                      {!item.hasService && <span>{t('maintenance.probe')}</span>}
                    </span>
                    {shows('times') && (
                      <span className="text-xs text-muted-foreground">
                        {start}
                        <br />
                        {end}
                      </span>
                    )}
                  </span>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {data.total > data.items.length && (
        <p className="text-xs text-muted-foreground">
          {t('maintenance.showing', { shown: data.items.length, total: data.total })}
        </p>
      )}
    </div>
  );
}
export const widgetUI: WidgetUI = {
  name: 'pageWidgets.widgetMaintenanceSchedule',
  description: 'pageWidgets.widgetMaintenanceScheduleDesc',
  category: 'monitoring',
  keywords: ['maintenance', 'schedule', 'manutenção', 'agenda'],
  defaultConfig: defaultMaintenanceConfig,
  parse: widgetMaintenanceScheduleWidget.parseConfig,
  View: ({ config }) => <MaintenanceView config={config as MaintenanceConfig} />,
  Editor: ({ config, onChange }) => (
    <Editor config={config as MaintenanceConfig} onChange={onChange} />
  ),
  Gallery: () => <CalendarClock aria-hidden="true" />,
  canSubmit: (config) => !!widgetMaintenanceScheduleWidget.parseConfig(config),
};
