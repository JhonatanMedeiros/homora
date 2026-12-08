import { useWidgetHost } from '../../../ui/host.js';
import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import { Field, FieldLabel } from '@homora/ui/field';
import { createElement, useEffect, useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@homora/ui/popover';
import { Button } from '@homora/ui/button';
import { FieldGroup } from '@homora/ui/field';
import { CalendarDays } from 'lucide-react';
import { type CountdownConfig } from '../../../countdown.js';
import type { EventCalendar } from './event-calendar.js';
/**
 * The calendar and its date library are downloaded when the editor opens, so they are usually
 * there when the picker does. No `Suspense`: a late calendar would leave keyboard focus below it.
 */
function useEventCalendar() {
  const [calendar, setCalendar] = useState<{ Component?: typeof EventCalendar }>({});
  useEffect(() => {
    let mounted = true;
    void import('./event-calendar.js').then(
      (module) => mounted && setCalendar({ Component: module.EventCalendar }),
    );
    return () => {
      mounted = false;
    };
  }, []);
  return calendar.Component;
}
/** The date and time of the event, picked from a calendar with hour and minute selects. */
export function EventDateField({
  config,
  setConfig,
}: {
  config: CountdownConfig;
  setConfig: (patch: Partial<CountdownConfig>) => void;
}) {
  const { t, locale } = useWidgetHost();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const calendar = useEventCalendar();
  return (
    <Field>
      <FieldLabel htmlFor="pw-target">{t('pageWidgets.eventDate')}</FieldLabel>
      <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
        <PopoverTrigger asChild>
          <Button id="pw-target" type="button" variant="outline" className="justify-start">
            <CalendarDays data-icon="inline-start" />
            {config.localDateTime
              ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
                  new Date(`${config.localDateTime.slice(0, 10)}T12:00:00`),
                ) + `, ${config.localDateTime.slice(11)}`
              : t('pageWidgets.chooseDate')}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          {calendar ? (
            createElement(calendar, { config, setConfig })
          ) : (
            <p role="status" className="p-3 text-sm text-muted-foreground">
              {t('common.loading')}
            </p>
          )}
          <FieldGroup className="gap-3 border-t p-3">
            <Field>
              <FieldLabel htmlFor="pw-hour">{t('pageWidgets.eventHour')}</FieldLabel>
              <FormSelect
                id="pw-hour"
                disabled={!config.localDateTime}
                value={config.localDateTime.slice(11, 13) || '00'}
                onChange={(event) =>
                  setConfig({
                    localDateTime: `${config.localDateTime.slice(0, 11)}${event.target.value}:${config.localDateTime.slice(14, 16)}`,
                  })
                }
              >
                {Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0')).map(
                  (hour) => (
                    <FormSelectOption key={hour} value={hour}>
                      {hour}
                    </FormSelectOption>
                  ),
                )}
              </FormSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor="pw-minute">{t('pageWidgets.eventMinute')}</FieldLabel>
              <FormSelect
                id="pw-minute"
                disabled={!config.localDateTime}
                value={config.localDateTime.slice(14, 16) || '00'}
                onChange={(event) =>
                  setConfig({
                    localDateTime: `${config.localDateTime.slice(0, 14)}${event.target.value}`,
                  })
                }
              >
                {Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0')).map(
                  (minute) => (
                    <FormSelectOption key={minute} value={minute}>
                      {minute}
                    </FormSelectOption>
                  ),
                )}
              </FormSelect>
            </Field>
            <Button type="button" variant="outline" onClick={() => setCalendarOpen(false)}>
              {t('pageWidgets.dateTimeDone')}
            </Button>
          </FieldGroup>
        </PopoverContent>
      </Popover>
    </Field>
  );
}
