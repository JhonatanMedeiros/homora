import { useNow } from '@/hooks/use-now';
import { t, dates } from '@/i18n';
import { RulerAxis, RulerTrack } from '@/features/monitoring/rulers/index';
import { DAY_MINUTES, weekSegments, zonedMoment } from '@/features/monitoring/rulers/index';
import { minuteValue, type DraftWindow } from './rule-draft';

const clock = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
const HOURS = [6, 12, 18].map((hour) => ({ position: hour / 24, label: clock(hour * 60) }));
const DAYS = [0, 1, 2, 3, 4, 5, 6] as const;

/** The weekly windows being edited, one track per day, with where "now" falls in their time zone. */
export function RuleWeekRuler({ windows, timeZone }: { windows: DraftWindow[]; timeZone: string }) {
  const now = useNow();
  const days = weekSegments(
    windows.map((window) => ({
      day: window.day,
      startMinute: minuteValue(window.start, false),
      endMinute: minuteValue(window.end, true),
    })),
  );
  const moment = zonedMoment(timeZone, now);
  const inside =
    moment !== null &&
    (days[moment.day] ?? []).some((s) => moment.minute >= s.start && moment.minute < s.end);
  // 4 January 1970 was a Sunday, day 0 of a schedule.
  const weekday = {
    format: (day: Date | number) => dates().format(day, { weekday: 'short', timeZone: 'UTC' }),
  };
  return (
    <figure className="m-0 flex flex-col gap-1.5 rounded-lg border p-3">
      <figcaption className="text-sm text-muted-foreground">
        {moment === null
          ? t('alertRules.ruler.zone')
          : t(inside ? 'alertRules.ruler.inside' : 'alertRules.ruler.outside', {
              time: clock(moment.minute),
              zone: timeZone,
            })}
      </figcaption>
      <div className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-2 gap-y-1">
        <span />
        <RulerAxis ticks={HOURS} />
        {DAYS.map((day) => {
          const segments = days[day]!;
          const hours = segments.map((s) => `${clock(s.start)}–${clock(s.end)}`).join(', ');
          return (
            <div key={day} className="contents">
              <span aria-hidden="true" className="font-mono text-xs text-muted-foreground">
                {weekday.format(Date.UTC(1970, 0, 4 + day))}
              </span>
              <span>
                <span className="sr-only">
                  {t(`alertRules.day.${day}`)}: {hours || t('alertRules.ruler.none')}
                </span>
                <RulerTrack
                  now={moment?.day === day ? moment.minute / DAY_MINUTES : undefined}
                  blocks={segments.map((s) => ({
                    key: `${s.start}-${s.end}`,
                    left: s.start / DAY_MINUTES,
                    width: (s.end - s.start) / DAY_MINUTES,
                    className: 'bg-info',
                  }))}
                />
              </span>
            </div>
          );
        })}
      </div>
    </figure>
  );
}
