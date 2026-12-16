import { WidgetErrorBoundary } from '../widget-error-boundary';
import { WidgetHost } from '../widget-host';
import { useWidgetMonitoring } from '../readings/index';
import type { PageRow } from '@/features/workspace/home-pages/use-pages';
import { t, tOr } from '@/i18n/index';
import type { WidgetUI } from '@homora/widgets/ui';

type GenericPreviewProps = {
  type: string;
  entry: WidgetUI;
  parsedConfig: unknown | null;
  connectionId: number | null;
  name: string;
  wide: boolean;
  groups?: { name: string; pageId: number | null }[];
  pages: PageRow[];
  monitoring: ReturnType<typeof useWidgetMonitoring>;
};

export function GenericPreview({
  type,
  entry,
  parsedConfig,
  connectionId,
  name,
  wide,
  groups,
  pages,
  monitoring,
}: GenericPreviewProps) {
  const View = entry.View;
  return (
    <aside
      aria-label={t('pageWidgets.preview')}
      className="flex flex-col gap-2 rounded-md bg-muted/50 p-3"
    >
      <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {t('pageWidgets.preview')}
      </span>
      <div className="flex min-w-0 flex-col gap-3 rounded-md border bg-card p-3">
        <span className="truncate text-sm font-medium">{name || tOr(entry.name, entry.name)}</span>
        {parsedConfig === null ? (
          <p className="text-xs text-muted-foreground">{t('pageWidgets.previewIncomplete')}</p>
        ) : (
          <WidgetErrorBoundary key={type}>
            <WidgetHost
              connectionId={connectionId}
              incidentReading={monitoring}
              wide={wide}
              groups={groups}
              pages={pages}
            >
              <View config={parsedConfig} />
            </WidgetHost>
          </WidgetErrorBoundary>
        )}
      </div>
      <span className="text-xs text-muted-foreground">{t('pageWidgets.previewHint')}</span>
    </aside>
  );
}
