import { describe, expect, it } from 'vitest';
import { withinDaily } from '../data/daily';
import { projectView } from '../profiles/privacy';
import {
  defaultIncidents,
  defaultPrivacy,
  type TvIncidentSettings,
  type TvPrivacy,
} from '../profiles/profile';
import { incidentLink } from '../qr-link';
import { presetProfile } from '../profiles/presets';
import { service, tvSource } from '../test-source';
import { observe, type Tracker } from './tracker';

type Down = { id: number; monitorId: number; startedAt?: number; origin?: 'manual' };

function view(down: Down[], statuses: Record<number, string> = {}, privacy?: Partial<TvPrivacy>) {
  const source = tvSource({
    statuses: Object.fromEntries(
      [1, 2, 3].map((id) => [
        id,
        {
          status:
            statuses[id] ?? (down.some((d) => d.monitorId === id) ? 'unavailable' : 'available'),
          latencyMs: 10,
        },
      ]),
    ) as never,
    incidents: down.map((item) => ({
      id: item.id,
      monitorId: item.monitorId,
      monitorName: `monitor ${item.monitorId}`,
      origin: item.origin ?? 'automatic',
      startedAt: item.startedAt ?? 0,
      endedAt: null,
      acknowledgement: null,
    })),
  });
  return projectView(
    source,
    { ...defaultPrivacy(), ...privacy },
    { service: String, group: String },
    1000,
  );
}

function run(settings: Partial<TvIncidentSettings> = {}) {
  let tracker: Tracker | null = null;
  return (next: ReturnType<typeof view>, now = 1000) => {
    const result = observe(tracker, next, { ...defaultIncidents(), ...settings }, now);
    tracker = result.tracker;
    return {
      active: result.tracker.active.map((alert) => alert.key),
      started: result.started.map((alert) => alert.key),
      recovered: result.recovered.map((item) => [item.alert.key, item.durationMs]),
    };
  };
}

describe('incident tracking', () => {
  it('shows what was already failing without announcing it', () => {
    const see = run();
    expect(see(view([{ id: 1, monitorId: 2 }]))).toEqual({
      active: ['incident:1'],
      started: [],
      recovered: [],
    });
  });

  it('announces simultaneous failures together, once, across repeated reads', () => {
    const see = run();
    see(view([]));
    const both = view([
      { id: 1, monitorId: 1 },
      { id: 2, monitorId: 2 },
    ]);
    expect(see(both).started).toEqual(['incident:1', 'incident:2']);
    expect(see(both).started).toEqual([]);
  });

  it('tells of one recovery while the other incident stays', () => {
    const see = run();
    see(view([]));
    see(
      view([
        { id: 1, monitorId: 1, startedAt: 500 },
        { id: 2, monitorId: 2 },
      ]),
    );
    expect(see(view([{ id: 2, monitorId: 2 }]), 60_500)).toEqual({
      active: ['incident:2'],
      started: [],
      recovered: [['incident:1', 60_000]],
    });
  });

  it('does not call it recovered when the privacy stops showing it', () => {
    const see = run();
    see(view([]));
    see(view([{ id: 1, monitorId: 2 }]));
    const excluded = view(
      [{ id: 1, monitorId: 2 }],
      {},
      {
        excludedMonitors: [{ id: 2, name: 'Backup' }],
      },
    );
    expect(see(excluded)).toEqual({ active: [], started: [], recovered: [] });
  });

  it('includes slow services only when asked', () => {
    const slow = view([], { 1: 'available' });
    slow.monitors[0]!.state = 'degraded';
    expect(run()(slow).active).toEqual([]);
    expect(run({ degraded: true })(slow).active).toEqual(['degraded:1']);
  });

  it('filters by origin, scope, duration and maintenance', () => {
    const failing = view([{ id: 1, monitorId: 2, origin: 'manual', startedAt: 0 }]);
    expect(run({ manual: false })(failing).active).toEqual([]);
    expect(run({ scope: 'favorites' })(failing).active).toEqual([]);
    expect(run({ scope: 'selected', selected: [{ id: 2, name: '' }] })(failing).active).toEqual([
      'incident:1',
    ]);
    expect(run({ minMinutes: 2 })(failing, 60_000).active).toEqual([]);
    expect(run({ minMinutes: 2 })(failing, 120_000).active).toEqual(['incident:1']);
    failing.monitors.find((monitor) => monitor.id === 2)!.state = 'maintenance';
    expect(run()(failing).active).toEqual([]);
    expect(run({ duringMaintenance: true })(failing).active).toEqual(['incident:1']);
  });
});

const at = (hours: number) => new Date(2026, 0, 10, hours, 0).getTime();

it('reads a daily span across midnight', () => {
  const night = { from: '22:00', to: '06:00' };
  expect([at(23), at(2), at(6), at(12)].map((now) => withinDaily(now, night))).toEqual([
    true,
    true,
    false,
    false,
  ]);
});

it('offers a QR link only where the address may be read', () => {
  const profile = presetProfile('custom', 'x');
  const alert = run()(view([{ id: 1, monitorId: 2 }]));
  expect(alert.active).toEqual(['incident:1']);
  const technical: TvPrivacy = {
    ...defaultPrivacy(),
    mode: 'technical',
    details: ['addresses'],
  };
  const shown = view([{ id: 1, monitorId: 2 }], {}, technical);
  const subject = observe(null, shown, defaultIncidents(), 1000).tracker.active[0]!;
  const link = (privacy: TvPrivacy, qr: boolean) =>
    incidentLink(
      subject,
      shown,
      { ...profile, privacy, incidents: { ...profile.incidents, qr } },
      'http://homora.test',
    );
  expect(link(technical, true)).toBe('http://homora.test/services/2');
  expect(link(technical, false)).toBeNull();
  expect(link(defaultPrivacy(), true)).toBeNull();
  expect(service(2, 'Backup', 'Apps').url).toContain('token');
  expect(link(technical, true)).not.toContain('token');
});
