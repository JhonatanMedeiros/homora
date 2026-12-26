/** The day line beside the list, and the hour chosen on it. */
import { useState, type ReactNode } from 'react';
import type { NetworkEvents } from '@homora/contracts';
import { isIncidentCategory, type NetworkEventCategory } from '@homora/shared';
import { formatTime, t } from '@/i18n';
import { dayHours, entriesOfHour } from './day-hours';
import { DayLine } from './day-line';

export function DayView({
  data,
  category,
  children,
}: {
  data: NetworkEvents;
  category?: NetworkEventCategory;
  /** The list of the entries that the chosen hour, or the whole day, leaves. */
  children: (entries: NetworkEvents['entries']) => ReactNode;
}) {
  const [hour, setHour] = useState<number | null>(null);
  const hours = dayHours(data, isIncidentCategory(category));
  // A filter or a refresh can leave the chosen hour with nothing, or out of the day.
  const chosen = hours.find((item) => item.start === hour && item.marks.length > 0) ?? null;
  return (
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[19rem_minmax(0,1fr)]">
      <DayLine hours={hours} selected={chosen?.start ?? null} onSelect={setHour} />
      <div className="flex min-w-0 flex-col gap-3">
        {chosen ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t('netevents.day.showing', { time: formatTime(chosen.start) })}
          </p>
        ) : null}
        {children(chosen ? entriesOfHour(data, chosen.start) : data.entries)}
      </div>
    </div>
  );
}
