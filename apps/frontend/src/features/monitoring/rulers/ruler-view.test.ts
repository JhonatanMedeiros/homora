import { describe, expect, it } from 'vitest';
import { maintenanceRuler, weekSegments, zonedMoment } from './ruler-view';

const HOUR = 3_600_000;
const NOW = new Date(2026, 11, 16, 12).getTime();
const at = (id: number, serviceId: number, from: number, to: number) => ({
  id,
  serviceId,
  startsAt: NOW + from * HOUR,
  endsAt: NOW + to * HOUR,
  note: '',
});

describe('maintenanceRuler', () => {
  it('clips windows to the period and keeps one row per service, soonest first', () => {
    const view = maintenanceRuler(
      [at(1, 7, 4, 10), at(2, 8, -5, 4), at(3, 7, 20, 40), at(4, 9, 30, 31)],
      NOW,
      'day',
    );
    expect(view.now).toBeCloseTo(2 / 24);
    expect(view.rows.map((row) => row.serviceId)).toEqual([8, 7]);
    expect(view.rows[0]!.windows[0]).toMatchObject({ left: 0, open: true });
    expect(view.rows[0]!.windows[0]!.width).toBeCloseTo(6 / 24);
    // The second window of service 7 runs past the end of the ruler.
    expect(view.rows[1]!.windows.map((item) => item.open)).toEqual([false, false]);
    expect(view.rows[1]!.windows[1]!.left).toBeCloseTo(22 / 24);
    expect(view.rows[1]!.windows[1]!.width).toBeCloseTo(2 / 24);
  });
  it('reaches a week ahead and ticks each local midnight', () => {
    const view = maintenanceRuler([at(4, 9, 30, 31)], NOW, 'week');
    expect(view.rows).toHaveLength(1);
    // Both edges are midnights here.
    expect(view.ticks).toHaveLength(8);
    expect(view.ticks.every((tick) => new Date(tick.at).getHours() === 0)).toBe(true);
  });
});

describe('weekSegments', () => {
  it('splits a window that crosses midnight, Saturday into Sunday', () => {
    const days = weekSegments([{ day: 6, startMinute: 1380, endMinute: 120 }]);
    expect(days[6]).toEqual([{ start: 1380, end: 1440 }]);
    expect(days[0]).toEqual([{ start: 0, end: 120 }]);
  });
  it('adds nothing for unfinished or empty entries, nor after a midnight end', () => {
    const days = weekSegments([
      { day: 1, startMinute: Number.NaN, endMinute: 600 },
      { day: 2, startMinute: 600, endMinute: 600 },
      { day: 3, startMinute: 600, endMinute: 0 },
    ]);
    expect(days.flat()).toEqual([{ start: 600, end: 1440 }]);
  });
});

describe('zonedMoment', () => {
  it('reads the weekday and minute in the given zone', () => {
    // Sunday 01:30 UTC is still Saturday evening in São Paulo.
    const instant = Date.UTC(2026, 11, 20, 1, 30);
    expect(zonedMoment('UTC', instant)).toEqual({ day: 0, minute: 90 });
    expect(zonedMoment('America/Sao_Paulo', instant)).toEqual({ day: 6, minute: 1350 });
  });
  it('answers null for a zone that is not one', () => {
    expect(zonedMoment('Nowhere/Nothing', NOW)).toBeNull();
    expect(zonedMoment('  ', NOW)).toBeNull();
  });
});
