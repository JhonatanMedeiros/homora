import { useState } from 'react';
import type { Maintenance, Service } from '@homora/shared';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@homora/ui/tooltip';
import { formatDateTime, formatTime, getLocale, t } from '@/i18n';
import { maintenanceRuler, type RulerRow, type RulerSpan } from './ruler-view';
import { RulerAxis, RulerTrack } from './ruler-track';

const OPEN_BLOCK = 'bg-info';
const AHEAD_BLOCK = 'border border-info bg-info/25';

function windowLines(row: RulerRow) {
  return row.windows.map(({ window, open }) => {
    const range = t('maint.range', {
      start: formatDateTime(window.startsAt),
      end: formatDateTime(window.endsAt),
    });
    return `${t(open ? 'maintview.ruler.open' : 'maintview.ruler.ahead')}: ${range}`;
  });
}

function Row({
  row,
  name,
  now,
  onOpen,
}: {
  row: RulerRow;
  name: string;
  now: number;
  onOpen: () => void;
}) {
  const lines = windowLines(row);
  return (
    <li>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            aria-label={t('maintview.ruler.row', { name, windows: lines.join('; ') })}
            onClick={onOpen}
            className="flex h-auto w-full flex-col items-stretch gap-1.5 px-0 py-1.5 font-normal whitespace-normal pointer-coarse:min-h-11"
          >
            <span className="truncate text-left text-sm">{name}</span>
            <RulerTrack
              now={now}
              blocks={row.windows.map((item) => ({
                key: item.window.id,
                left: item.left,
                width: item.width,
                className: item.open ? OPEN_BLOCK : AHEAD_BLOCK,
              }))}
            />
          </Button>
        </TooltipTrigger>
        <TooltipContent className="flex flex-col gap-0.5">
          {lines.map((line, index) => (
            <span key={row.windows[index]!.window.id}>{line}</span>
          ))}
        </TooltipContent>
      </Tooltip>
    </li>
  );
}

function countOverlappingPairs(windows: Maintenance[]) {
  let pairs = 0;
  for (let i = 0; i < windows.length; i++) {
    for (let j = i + 1; j < windows.length; j++) {
      const a = windows[i]!;
      const b = windows[j]!;
      if (a.serviceId !== b.serviceId && a.startsAt < b.endsAt && b.startsAt < a.endsAt) pairs++;
    }
  }
  return pairs;
}

/** Open and scheduled windows on a time line, with a marker that moves with the clock. */
export function MaintenanceRuler({
  windows,
  now,
  services,
  navigate,
}: {
  windows: Maintenance[];
  now: number;
  services: Service[];
  navigate: (path: string) => void;
}) {
  const [span, setSpan] = useState<RulerSpan>('day');
  const view = maintenanceRuler(windows, now, span);
  const names = new Map(services.map((service) => [service.id, service.name]));
  const weekday = new Intl.DateTimeFormat(getLocale(), { weekday: 'short' });
  const rows = view.rows.filter((row) => names.has(row.serviceId));
  const overlaps = countOverlappingPairs(
    windows.filter((item) => names.has(item.serviceId) && item.endsAt > now),
  );
  return (
    <section
      aria-label={t('maintview.ruler.title')}
      className="flex flex-col gap-3 rounded-xl border bg-card p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base">{t('maintview.ruler.title')}</h2>
          {overlaps > 0 && (
            <Badge
              variant="outline"
              data-homora="maintenance-overlap-badge"
              className="border-warning/50 bg-warning/10 text-warning"
            >
              {overlaps === 1
                ? t('maintview.ruler.overlap.one')
                : t('maintview.ruler.overlap.other', { count: overlaps })}
            </Badge>
          )}
        </div>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={span}
          onValueChange={(value) => {
            if (value === 'day' || value === 'week') setSpan(value);
          }}
          aria-label={t('maintview.ruler.span')}
        >
          <ToggleGroupItem value="day" className="px-3.5 pointer-coarse:h-11">
            {t('maintview.ruler.day')}
          </ToggleGroupItem>
          <ToggleGroupItem value="week" className="px-3.5 pointer-coarse:h-11">
            {t('maintview.ruler.week')}
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <p className="text-xs text-muted-foreground">
        {t('maintview.ruler.legend', { time: formatTime(now) })}
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('maintview.ruler.empty')}</p>
      ) : (
        <TooltipProvider>
          <div>
            <RulerAxis
              ticks={view.ticks.map((tick) => ({
                position: tick.position,
                label: span === 'day' ? formatTime(tick.at) : weekday.format(tick.at),
              }))}
            />
            <ul className="m-0 flex list-none flex-col p-0">
              {rows.map((row) => (
                <Row
                  key={row.serviceId}
                  row={row}
                  name={names.get(row.serviceId)!}
                  now={view.now}
                  onOpen={() => navigate(`/services/${row.serviceId}`)}
                />
              ))}
            </ul>
          </div>
        </TooltipProvider>
      )}
    </section>
  );
}
