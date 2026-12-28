import { describe, expect, it, vi } from 'vitest';
import type { IntegrationTransport } from '../../backend.js';
import { createFrigateAdapter } from './backend.js';
import { createFrigatePresentation } from './frontend.js';
import { createFrigateRegistration } from './registration.js';

const config = {
  url: 'https://frigate.example.test',
  username: 'viewer',
  secret: 'frigate-test-password',
};
const NOW = 1_780_315_200_000;
const inputError = (code: string) => new Error(code);
const page = (start: number) =>
  Array.from({ length: 200 }, (_, index) => ({
    field: 'eventTypes',
    label: 'person',
    start_time: start - index,
  }));
const serve = (events: (path: URL) => unknown) =>
  vi.fn<IntegrationTransport>(async ({ path }) => ({
    status: 200,
    body: path.startsWith('/api/events')
      ? events(new URL(path, config.url))
      : { cameras: { front: { enabled: true, camera_fps: 5 } } },
  }));
const eventPaths = (transport: ReturnType<typeof serve>) =>
  transport.mock.calls
    .map(([request]) => new URL(request.path, config.url))
    .filter((url) => url.pathname === '/api/events');
const collect = (transport: IntegrationTransport) =>
  createFrigateAdapter(transport, inputError, () => NOW).collect(config);

describe('frigate events', () => {
  it('reads a 24 hour window without thumbnails, paging by start time', async () => {
    const transport = serve((url) =>
      url.searchParams.get('before') === '1780315200' ? page(1_780_315_000) : [],
    );
    expect((await collect(transport)).events).toMatchObject({ total: 200, truncated: false });
    const [first, second] = eventPaths(transport);
    expect(Object.fromEntries(first!.searchParams)).toEqual({
      after: '1780228800',
      before: '1780315200',
      limit: '200',
      include_thumbnails: '0',
    });
    expect(second!.searchParams.get('before')).toBe('1780314801');
  });

  it('stops at five pages and marks the counts as a lower bound', async () => {
    const transport = serve((url) => page(Number(url.searchParams.get('before')) - 1));
    expect((await collect(transport)).events).toMatchObject({ total: 1000, truncated: true });
    expect(eventPaths(transport)).toHaveLength(5);
  });
});

const failure = (transport: IntegrationTransport) =>
  collect(transport).then(
    () => undefined,
    (error: unknown) => error,
  );

describe('frigate failures', () => {
  const delay = createFrigateRegistration(inputError).retryDelaySeconds!;
  it('pauses after a rejected login, not after a network failure', async () => {
    const rejected = await failure(async () => {
      throw new Error('Integration authentication failed.');
    });
    expect(delay(rejected)).toBe(60);
    const offline = await failure(async () => {
      throw new Error('Connection failed.');
    });
    expect(delay(offline)).toBeNull();
  });
});

describe('frigate card', () => {
  const card = createFrigatePresentation((key) => key);
  const idle = { fps: null, quality: null, reconnects: null, stalls: null };

  it('lists problem cameras first and marks truncated counts', () => {
    const stats = card.stats({
      cameras: [
        { name: 'attic', state: 'disabled', ...idle },
        { name: 'front', state: 'online', fps: 9.6, quality: 'fair', reconnects: 2, stalls: 0 },
        { name: 'garage', state: 'offline', ...idle },
      ],
      counts: { online: 1, offline: 1, disabled: 1, unknown: 0 },
      events: {
        total: 1000,
        truncated: true,
        labels: [{ field: 'eventTypes', label: 'person', count: 1000 }],
      },
    });
    expect(stats).toEqual([
      { field: 'camerasOnline', label: 'frigate.camerasOnline', value: '1/2' },
      { field: 'events', label: 'frigate.events', value: '1000+' },
      { field: 'eventTypes', label: 'person', value: '1000+' },
      { field: 'reconnects', label: 'frigate.reconnects', value: '2' },
      { field: 'cameras', label: 'garage', value: 'frigate.offline' },
      { field: 'cameras', label: 'front', value: '10 FPS · frigate.quality.fair' },
      { field: 'cameras', label: 'attic', value: 'frigate.disabled' },
    ]);
  });

  it('shortens a long camera name so that its state stays visible', () => {
    const stats = card.stats({
      cameras: [{ name: 'driveway_north_entrance_wide_angle', state: 'offline', ...idle }],
      counts: { online: 0, offline: 1, disabled: 0, unknown: 0 },
      events: { total: 0, truncated: false, labels: [] },
    });
    expect(stats?.at(-1)).toEqual({
      field: 'cameras',
      label: 'driveway_north_en…',
      value: 'frigate.offline',
    });
  });

  it('shows nothing for data it did not produce', () => {
    expect(card.stats({ cameras: 'x' })).toBeNull();
  });
});
