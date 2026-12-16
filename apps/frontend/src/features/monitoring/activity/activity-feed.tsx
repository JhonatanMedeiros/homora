import { useState } from 'react';
import { ChevronDown, Layers } from 'lucide-react';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@homora/ui/collapsible';
import { SectionTitle } from '@/components/section-title';
import { getLocale, t } from '@/i18n';
import { foldBursts, formatEventTime, nodeDotClass } from './activity-burst';
import { eventTitleKey, groupByDay, type ActivityEvent } from './activity-model';
import { TrailEventRow } from './activity-trail-row';

const dayLabel = (label: 'today' | 'yesterday' | Date) =>
  label === 'today'
    ? t('activity.today')
    : label === 'yesterday'
      ? t('activity.yesterday')
      : new Intl.DateTimeFormat(getLocale(), { dateStyle: 'long' }).format(label);

function BurstRow({ events }: { events: ActivityEvent[] }) {
  const [open, setOpen] = useState(false);
  const first = events[0]!;
  const last = events.at(-1)!;
  const span = `${formatEventTime(last.createdAt)}–${formatEventTime(first.createdAt)}`;
  return (
    <li className="relative py-3 pl-6" data-homora="activity-burst">
      <span
        aria-hidden="true"
        className={`absolute top-4 left-0 size-2.5 -translate-x-1/2 rounded-full ring-2 ring-card ${nodeDotClass(first.outcome)}`}
      />
      <Collapsible open={open} onOpenChange={setOpen}>
        <div className="flex flex-wrap items-center gap-2">
          <CollapsibleTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={
                open
                  ? t('activity.burst.collapse')
                  : t('activity.burst.expand', { count: events.length })
              }
              className="group h-auto min-w-0 flex-1 justify-start gap-2 px-1.5 py-1 text-left font-normal"
            >
              <ChevronDown
                aria-hidden="true"
                className="size-3.5 shrink-0 text-muted-foreground transition-transform group-data-[state=closed]:-rotate-90"
              />
              <span className="text-sm font-medium">{t(eventTitleKey(first))}</span>
              <Badge variant="secondary" className="gap-1 font-mono text-xs tabular-nums">
                <Layers className="size-3" aria-hidden="true" />
                {t('activity.burst.count', { count: events.length })}
              </Badge>
            </Button>
          </CollapsibleTrigger>
          <Badge variant="outline">{t(`activity.chip.${first.kind}`)}</Badge>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">{span}</span>
        </div>
        <CollapsibleContent className="mt-2">
          <ul className="m-0 ml-2 flex list-none flex-col divide-y border-l border-border/80 p-0">
            {events.map((event) => (
              <TrailEventRow key={event.id} event={event} nested />
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

/** Commit-trail activity feed: a continuous vertical rail with semantic nodes and folded bursts. */
export function ActivityFeed({ events }: { events: ActivityEvent[] }) {
  return (
    <>
      {groupByDay(events).map((group) => {
        const entries = foldBursts(group.events);
        return (
          <section key={group.key} className="flex flex-col gap-3">
            <SectionTitle count={group.events.length}>{dayLabel(group.label)}</SectionTitle>
            <div className="rounded-lg border bg-card px-4 py-1">
              <ul className="m-0 ml-1.5 flex list-none flex-col divide-y border-l border-border p-0">
                {entries.map((entry) =>
                  entry.type === 'burst' ? (
                    <BurstRow key={entry.key} events={entry.events} />
                  ) : (
                    <TrailEventRow key={entry.event.id} event={entry.event} />
                  ),
                )}
              </ul>
            </div>
          </section>
        );
      })}
    </>
  );
}
