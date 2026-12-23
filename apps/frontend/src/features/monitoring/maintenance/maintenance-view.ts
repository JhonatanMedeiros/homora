import { MAINTENANCE_MAX_MS, MAINTENANCE_MIN_MS } from '@homora/shared';
import { dates } from '@/i18n/index';

/** The value a `datetime-local` input takes, in the chosen time zone. */
export const toLocalInput = (time: number) => dates().toInput(time);
/** Epoch milliseconds of a `datetime-local` value; NaN when incomplete or skipped by the clock. */
export const fromLocalInput = (value: string) => dates().fromInput(value);

/** Is this a window the server will accept: after its start, between a minute and 30 days. */
export function validWindow(startsAt: number, endsAt: number) {
  const length = endsAt - startsAt;
  return Number.isFinite(length) && length >= MAINTENANCE_MIN_MS && length <= MAINTENANCE_MAX_MS;
}
