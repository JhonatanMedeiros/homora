import { Clock } from '@homora/widgets/clock/ui';
import { WidgetHost } from '@/features/workspace/widgets/widget-host';
import type { useClockPreferences } from '@/hooks/use-clock-preferences';
import { t } from '@/i18n/index';

/** How the top bar will look with the chosen clock settings. */
export function TopBarPreview({
  enabled,
  clock,
}: {
  enabled: boolean;
  clock: ReturnType<typeof useClockPreferences>;
}) {
  return (
    <div className="flex flex-col gap-2 p-4">
      <span className="font-mono text-xs text-muted-foreground">{t('settings.ui.preview')}</span>
      {enabled ? (
        <div className="rounded-md border bg-background px-4 py-2">
          <WidgetHost>
            <Clock preferences={clock} />
          </WidgetHost>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t('settings.ui.previewOff')}</p>
      )}
    </div>
  );
}
