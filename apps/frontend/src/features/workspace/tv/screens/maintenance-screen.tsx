import { formatShortDateTime, t } from '@/i18n';
import type { ScreenProps } from './screen-props';
import { Panel } from './parts';

export function MaintenanceScreen({ view, now }: ScreenProps) {
  const windows = view.maintenance ?? [];
  if (windows.length === 0)
    return (
      <Panel>
        <p>{t('tv.maintenance.none')}</p>
      </Panel>
    );
  return windows.map((window) => (
    <Panel key={window.id} className="flex flex-col gap-1">
      <p className="text-lg font-semibold">{window.name ?? t('tv.maintenance.unnamed')}</p>
      <p className="text-sm text-muted-foreground">
        {window.startsAt <= now ? t('tv.maintenance.active') : t('tv.maintenance.scheduled')} ·{' '}
        {formatShortDateTime(window.startsAt)} – {formatShortDateTime(window.endsAt)}
      </p>
      {window.note && <p className="text-sm">{window.note}</p>}
    </Panel>
  ));
}
