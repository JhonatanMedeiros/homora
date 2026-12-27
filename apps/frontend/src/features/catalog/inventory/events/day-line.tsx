/** The day beside the list: one row an hour, each mark a shape of its own, and a way to choose one. */
import { Button } from '@homora/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { cn } from '@homora/ui/lib/utils';
import { hourText, t } from '@/i18n';
import type { DayHour, Mark } from './day-hours';

/** How many marks a row draws before it only counts the rest. */
const SHOWN = 6;

/** Shape first, color second. */
const MARKS: Record<Mark, string> = {
  joined: 'rounded-[2px] bg-success',
  left: 'rounded-[2px] border-2 border-muted-foreground',
  moved: 'rounded-full bg-info',
  failed: 'rotate-45 rounded-[1px] bg-destructive',
  unmeasured: 'rounded-full border-2 border-dashed border-warning',
};

const Shape = ({ mark }: { mark: Mark }) => (
  <span aria-hidden="true" data-mark={mark} className={cn('size-2.5 shrink-0', MARKS[mark])} />
);

const READ = { partial: 'netevents.day.partial', none: 'netevents.day.none' } as const;

function noteOf(read: DayHour['read']) {
  if (read === 'all') return '';
  return t(read === 'unloaded' ? 'netevents.day.unloaded' : READ[read]);
}

function HourRow({
  hour,
  selected,
  onSelect,
}: {
  hour: DayHour;
  selected: boolean;
  onSelect: (start: number) => void;
}) {
  const { start, marks, read, offset } = hour;
  const label = hourText(hour);
  const note = noteOf(read);
  const row = (
    <>
      <span className="w-14 shrink-0 text-left font-mono text-xs text-muted-foreground tabular-nums">
        {hour.time}
        {offset ? <span className="block text-[0.625rem]">{offset}</span> : null}
      </span>
      <span
        className={cn(
          'flex min-h-6 min-w-0 flex-1 items-center gap-1.5 border-l-2 pl-2',
          (read === 'none' || read === 'unloaded') && 'border-dashed',
        )}
      >
        {marks.slice(0, SHOWN).map(({ id, mark }) => (
          <Shape key={id} mark={mark} />
        ))}
        {marks.length > SHOWN ? (
          <span className="font-mono text-xs tabular-nums">+{marks.length - SHOWN}</span>
        ) : null}
        {note ? <span className="truncate text-xs text-muted-foreground">{note}</span> : null}
      </span>
    </>
  );
  const shape = 'flex h-auto w-full items-center justify-start gap-2 px-1 py-0 font-normal';
  return (
    <li data-hour={label} data-read={read}>
      {marks.length === 0 ? (
        <div className={shape}>{row}</div>
      ) : (
        <Button
          type="button"
          variant="ghost"
          aria-pressed={selected}
          aria-label={[t('netevents.day.hour', { time: label, count: marks.length }), note]
            .filter(Boolean)
            .join(', ')}
          onClick={() => onSelect(start)}
          className={cn(shape, 'aria-pressed:bg-primary/15 pointer-coarse:min-h-11')}
        >
          {row}
        </Button>
      )}
    </li>
  );
}

const LEGEND = ['joined', 'left', 'moved', 'failed', 'unmeasured'] as const;

export function DayLine({
  hours,
  selected,
  onSelect,
}: {
  hours: readonly DayHour[];
  selected: number | null;
  onSelect: (start: number | null) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle role="heading" aria-level={2}>
          {t('netevents.day')}
        </CardTitle>
        {selected === null ? null : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="pointer-coarse:h-11"
            onClick={() => onSelect(null)}
          >
            {t('netevents.day.whole')}
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <ul
          aria-label={t('netevents.day.legend')}
          className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-xs text-muted-foreground"
        >
          {LEGEND.map((mark) => (
            <li key={mark} className="flex items-center gap-1.5">
              <Shape mark={mark} />
              {t(`netevents.day.mark.${mark}`)}
            </li>
          ))}
        </ul>
        <ol aria-label={t('netevents.day.hours')} className="m-0 flex list-none flex-col p-0">
          {hours.map((hour) => (
            <HourRow
              key={hour.start}
              hour={hour}
              selected={selected === hour.start}
              onSelect={(start) => onSelect(selected === start ? null : start)}
            />
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
