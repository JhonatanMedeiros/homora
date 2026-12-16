import type { DeviceSlot } from '@homora/device-contract';
import type { Translate } from '../../i18n/messages.ts';

/** The id of a service as a link may carry it; anything else is not a service. */
export const serviceId = (value: unknown): number | null =>
  typeof value === 'string' && /^[1-9]\d{0,14}$/.test(value) ? Number(value) : null;

/**
 * Whether a link may be followed. Ids repeat across servers, so a link that names a pairing is good
 * for that one only. Links without it come from the app itself and from earlier versions.
 */
export const sameLinkPairing = (value: unknown, current: string | undefined) =>
  value === undefined || value === current;

export function duration(milliseconds: number, t: Translate) {
  const minutes = Math.max(1, Math.round(milliseconds / 60_000));
  if (minutes < 60) return t('durationMinutes', { minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t('durationHours', { hours, minutes: minutes % 60 });
  return t('durationDays', { days: Math.floor(hours / 24), hours: hours % 24 });
}

/** The bars of availability in words, for who cannot see them. */
export function availabilitySummary(slots: readonly DeviceSlot[], t: Translate) {
  const count = (...states: DeviceSlot['status'][]) =>
    slots.filter((slot) => states.includes(slot.status)).length;
  return t('availabilitySummary', {
    down: count('down', 'partial'),
    unknown: count('unknown'),
    total: slots.length,
  });
}

const round = (value: number) => Math.round(value * 10) / 10;

/**
 * SVG path of the latency over a box of the given size. The line breaks where there is no
 * measurement, so that a gap never looks like a good period.
 */
export function latencyPath(slots: readonly DeviceSlot[], width: number, height: number) {
  const highest = Math.max(1, ...slots.map((slot) => slot.latencyMs ?? 0));
  const step = width / Math.max(1, slots.length);
  let drawing = false;
  return slots
    .map(({ latencyMs }, index) => {
      if (latencyMs === null) {
        drawing = false;
        return '';
      }
      const x = round(index * step);
      const y = round(height - (latencyMs / highest) * height);
      // A flat stretch across the slot keeps a lone measurement visible.
      const command = `${drawing ? 'L' : 'M'}${x} ${y}L${round(x + step)} ${y}`;
      drawing = true;
      return command;
    })
    .join('');
}
