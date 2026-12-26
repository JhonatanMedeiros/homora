import { expect, it } from 'vitest';
import type { PageWidget } from '@homora/contracts';
import { defaultPrivacy, type TvPrivacy } from './profile';
import { widgetAccess, widgetTitle } from './widget-policy';

const widget = (type: string, change: Partial<PageWidget> = {}): PageWidget => ({
  id: 5,
  pageId: 1,
  type,
  name: '',
  config: {},
  connectionId: null,
  position: 0,
  version: 1,
  size: 'normal',
  ...change,
});
const access = (type: string, privacy: Partial<TvPrivacy> = {}, change?: Partial<PageWidget>) =>
  widgetAccess(widget(type, change), { ...defaultPrivacy(), ...privacy }).access;

it('hides what Shared must not show, and unknown kinds', () => {
  for (const type of ['note', 'rss-feed', 'public-ip', 'quick-links', 'docker-containers'])
    expect(access(type)).toBe('hidden');
  expect(access('something-new')).toBe('hidden');
  expect(access('uptime-kuma-monitors', {}, { connectionId: 3 })).toBe('hidden');
  expect(access('summary-proposals')).toBe('hidden');
});

it('keeps the safe kinds and draws health figures itself', () => {
  expect(access('clock')).toBe('shown');
  expect(access('weather')).toBe('reading');
  expect(access('recent-incidents')).toBe('covered');
  expect(access('countdown', { mode: 'discreet' })).toBe('hidden');
  expect(access('network-connectivity')).toBe('hidden');
});

it('shows an integration widget only when Technical selected that one', () => {
  const connected = { connectionId: 3 };
  const technical: Partial<TvPrivacy> = { mode: 'technical', details: ['integrations'] };
  expect(access('coolify-resources', technical, connected)).toBe('hidden');
  expect(
    access('coolify-resources', { ...technical, widgets: [{ id: 5, name: '' }] }, connected),
  ).toBe('shown');
});

it('does not use a widget title that says too much', () => {
  const titled = widget('clock', { name: 'http://nas.local' });
  expect(widgetTitle(titled, defaultPrivacy())).toBeNull();
  expect(widgetTitle(widget('clock', { name: 'Office' }), defaultPrivacy())).toBe('Office');
  expect(
    widgetTitle(widget('clock', { name: 'Office' }), { ...defaultPrivacy(), mode: 'discreet' }),
  ).toBeNull();
});
