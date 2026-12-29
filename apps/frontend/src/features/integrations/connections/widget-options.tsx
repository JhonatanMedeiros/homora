import { useEffect, useState } from 'react';
import { shownFields } from '@homora/widgets';
import { ShownFieldsField } from '@/components/shown-fields-field';
import { WidgetSkeleton } from '@/components/skeletons';
import { t } from '@/i18n';
import { readConnection } from '@/lib/connection-reading';
import { widgetStats, type WidgetStat } from './connection-model';

type Reading = { id: number; stats: WidgetStat[] | null };
type Props = { connectionId: number; type: string; hidden: string[] };

/** A connection widget as it would look with these choices, from a reading made now. */
export function ConnectionPreview({ connectionId, type, hidden }: Props) {
  const [reading, setReading] = useState<Reading | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void readConnection(connectionId, controller.signal)
      .then(({ data }) => widgetStats(type, data))
      .catch(() => null)
      .then((stats) => {
        if (!controller.signal.aborted) setReading({ id: connectionId, stats });
        return null;
      });
    return () => controller.abort();
  }, [connectionId, type]);
  const current = reading?.id === connectionId ? reading : null;
  const shows = shownFields({ hiddenFields: hidden });
  return (
    <aside
      aria-label={t('pageWidgets.preview')}
      className="flex min-w-0 flex-col gap-2 rounded-md bg-muted/50 p-3"
    >
      <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {t('pageWidgets.preview')}
      </span>
      {current === null ? (
        <WidgetSkeleton label={t('cardWidget.loading')} count={4} />
      ) : current.stats ? (
        <dl className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          {current.stats
            .filter((stat) => shows(stat.field))
            .map((stat) => (
              <div key={stat.label} className="flex min-w-0 items-baseline gap-1.5">
                <dt className="shrink-0 text-xs text-muted-foreground">{stat.label}</dt>
                <dd className="min-w-0 truncate font-mono text-sm font-medium tabular-nums">
                  {stat.value}
                </dd>
              </div>
            ))}
        </dl>
      ) : (
        <p className="text-xs text-muted-foreground">{t('cardWidget.error')}</p>
      )}
    </aside>
  );
}

/** What a connection widget shows, with the result below the choices. */
export function ConnectionWidgetOptions({
  onChange,
  ...widget
}: Props & { onChange: (hidden: string[]) => void }) {
  return (
    <>
      <ShownFieldsField type={widget.type} hidden={widget.hidden} onChange={onChange} />
      <ConnectionPreview {...widget} />
    </>
  );
}
