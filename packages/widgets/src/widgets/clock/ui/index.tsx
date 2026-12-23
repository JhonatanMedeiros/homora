import { useEffect, useState } from 'react';
import { Clock as ClockIcon } from 'lucide-react';
import { clockPresentation, type ClockConfig } from '../../../clock.js';
import { useWidgetHost } from '../../../ui/host.js';

function useNow(seconds: boolean) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    // Ticks on the next boundary of the clock on screen, not on a drifting interval.
    const step = seconds ? 1_000 : 60_000;
    const shown = now.getTime();
    const tickAt = shown - (shown % step) + step;
    const delay = Math.max(0, tickAt - Date.now());
    const timer = window.setTimeout(() => setNow(new Date()), delay);
    return () => window.clearTimeout(timer);
  }, [now, seconds]);
  return now;
}

/** Time and date in the chosen format and time zone. */
export function Clock({ preferences }: { preferences: ClockConfig }) {
  const { locale, dates } = useWidgetHost();
  const now = useNow(preferences.seconds);
  const { time, date, zone } = clockPresentation.present({
    locale,
    config: preferences,
    now,
    dates,
  });
  const custom = preferences.timeZone && preferences.timeZone !== dates.zone();
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <time
        dateTime={now.toISOString()}
        className="font-mono text-2xl font-medium tracking-tight text-[color:var(--widget-accent,var(--accent-text))] tabular-nums sm:text-3xl"
      >
        {time}
      </time>
      {(preferences.date || custom) && (
        <span className="text-xs text-muted-foreground sm:text-sm">
          {[preferences.date && date, custom && zone].filter(Boolean).join(' · ')}
        </span>
      )}
    </div>
  );
}

export { Editor } from './editor.js';

export function Preview({ config, name }: { config: ClockConfig; name: string }) {
  const { t } = useWidgetHost();
  return (
    <aside
      aria-label={t('pageWidgets.preview')}
      className="flex flex-col gap-2 rounded-md bg-muted/50 p-3"
    >
      <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {t('pageWidgets.preview')}
      </span>
      <div className="flex flex-col gap-3 rounded-md border bg-card p-3">
        <span className="truncate text-sm font-medium">{name || t('pageWidgets.clock')}</span>
        <Clock preferences={config} />
      </div>
      <span className="text-xs text-muted-foreground">{t('pageWidgets.previewHint')}</span>
    </aside>
  );
}

import { clockWidget, defaultClockConfig } from '../../../clock.js';
import { Editor } from './editor.js';
import type { WidgetUI } from '../../../ui/types.js';
export const widgetUI: WidgetUI = {
  name: 'pageWidgets.clock',
  description: 'pageWidgets.clockDesc',
  category: 'time',
  keywords: ['time', 'date', 'timezone', 'hora', 'data', 'fuso', 'relógio'],
  defaultConfig: defaultClockConfig,
  parse: clockWidget.parseConfig,
  View: ({ config }) => <Clock preferences={config as ClockConfig} />,
  Editor: ({ config, onChange }) => <Editor config={config as ClockConfig} onChange={onChange} />,
  Gallery: () => <ClockIcon aria-hidden="true" />,
  Preview: ({ config, name }) => <Preview config={config as ClockConfig} name={name} />,
};
