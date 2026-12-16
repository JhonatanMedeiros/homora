import { describe, expect, it } from 'vitest';
import { projectView, type Generic } from './privacy';
import { defaultPrivacy, type TvPrivacy } from './profile';
import { tvSource } from '../test-source';

const generic: Generic = { service: (n) => `Service ${n}`, group: (n) => `Group ${n}` };
const view = (privacy: Partial<TvPrivacy> = {}, source = tvSource()) =>
  projectView(source, { ...defaultPrivacy(), ...privacy }, generic, 10_000);
const text = (privacy?: Partial<TvPrivacy>) => JSON.stringify(view(privacy));

describe('what a presentation can draw', () => {
  it('shows names and states in Shared, without addresses, descriptions or errors', () => {
    const shared = text();
    expect(shared).toContain('Backup');
    expect(shared).not.toContain('192.168');
    expect(shared).not.toContain('About');
    expect(shared).not.toContain('connection-refused');
  });

  it('shows in Technical only what was selected, and never credentials in an address', () => {
    const technical = text({ mode: 'technical', details: ['addresses'] });
    expect(technical).toContain('http://192.168.0.1:8080/admin');
    expect(technical).not.toContain('token');
    expect(technical).not.toContain('About');
  });

  it('ignores selected details outside Technical', () => {
    expect(text({ mode: 'shared', details: ['addresses'] })).not.toContain('192.168');
  });

  it('hides every name in Discreet until asked', () => {
    const discreet = text({ mode: 'discreet' });
    for (const name of ['Media', 'Backup', 'Router', 'Apps', 'Home', 'Network'])
      expect(discreet).not.toContain(name);
    expect(view({ mode: 'discreet' }).counts).toMatchObject({ ok: 2, down: 1 });
    expect(text({ mode: 'discreet', showNames: true })).toContain('Backup');
  });

  it('replaces a name that is an address', () => {
    const source = tvSource();
    source.services[0]!.name = 'nas.local';
    expect(view({}, source).monitors[0]!.name).toBe('Service 1');
  });

  it('leaves an excluded service out of lists, counts and incidents', () => {
    const excluded = view({ excludedMonitors: [{ id: 2, name: 'Backup' }] });
    expect(JSON.stringify(excluded)).not.toContain('Backup');
    expect(excluded.incidents).toEqual([]);
    expect(excluded.counts.down).toBe(0);
  });

  it('leaves out a group, and everything on a page that is not allowed', () => {
    expect(text({ excludedGroups: [{ id: 10, name: 'Apps' }] })).not.toContain('Media');
    const onlyNetwork = view({ pages: [{ id: 2, name: 'Network' }] });
    expect(onlyNetwork.monitors.map((monitor) => monitor.name)).toEqual(['Router']);
    expect(onlyNetwork.pages.map((page) => page.name)).toEqual(['Network']);
  });

  it('shows a held failure as unknown, even when technical errors are hidden', () => {
    const source = tvSource();
    source.statuses[1] = {
      status: 'unknown',
      reason: 'connectivity-lost',
      latencyMs: null,
    } as unknown as (typeof source.statuses)[1];
    const shared = view({}, source).monitors.find((monitor) => monitor.id === 1);
    expect(shared).toMatchObject({ state: 'unknown', error: { reason: 'connectivity-lost' } });
    expect(
      view({ mode: 'discreet' }, source).monitors.find((monitor) => monitor.id === 1)?.error,
    ).toEqual({ reason: 'connectivity-lost', httpStatus: null });
  });

  it('shows the alias in place of the name, incidents included', () => {
    const aliased = text({ aliases: [{ id: 2, name: 'Backup', alias: 'Copies' }] });
    expect(aliased).toContain('Copies');
    expect(aliased).not.toContain('Backup');
  });

  it('does not report fleet figures that would count what was excluded', () => {
    const overview = {
      settings: {},
      sla: { targetPct: 99, actualPct: 50 },
      incidents7d: 4,
      mttrMs: 1,
    };
    const source = tvSource({ overview: overview as never });
    expect(view({}, source).stats).not.toBeNull();
    expect(view({ excludedMonitors: [{ id: 2, name: 'Backup' }] }, source).stats).toBeNull();
  });
});
