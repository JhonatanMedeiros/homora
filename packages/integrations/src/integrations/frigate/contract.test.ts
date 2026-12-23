import { runAdapterContract } from '../../../test-support/adapter-contract.js';
import { fixture, urlCases } from '../../../test-support/integration-test-support.js';
import { createFrigateAdapter } from './backend.js';

const secret = 'frigate-test-password';
const validConfig = { url: 'https://frigate.example.test', username: 'viewer', secret };
const NOW = Date.parse('2026-06-01T12:00:00.000Z');

type Cameras = Record<string, unknown>;
type Body = { config: { cameras: Cameras }; stats: { cameras: Cameras }; events: unknown };
const valid: Body = {
  config: fixture('frigate/config.json') as Body['config'],
  stats: fixture('frigate/stats.json') as Body['stats'],
  events: fixture('frigate/events.json'),
};
const only = (name: string, reading: unknown = {}, events: unknown = []): Body => ({
  config: { cameras: { [name]: { enabled: true } } },
  stats: { cameras: { [name]: reading } },
  events,
});

/** The harness serves one body; this splits it between the three reads the adapter makes. */
runAdapterContract({
  name: 'frigate',
  create: (transport) =>
    createFrigateAdapter(
      async (request) => {
        const response = await transport(request);
        const body = response.body as Partial<Body> | null;
        const part = request.path.startsWith('/api/events') ? 'events' : request.path.slice(5);
        return response.status === 200 && body && typeof body === 'object' && part in body
          ? { ...response, body: body[part as keyof Body] }
          : response;
      },
      (code) => new Error(code),
      () => NOW,
    ),
  validConfig,
  secrets: [secret],
  invalidConfigs: [
    ...urlCases(['http://frigate.example.test', 'https://frigate.example.test/nvr']).map(
      ({ label, url }) => ({ label, config: { ...validConfig, url } }),
    ),
    { label: 'empty password', config: { ...validConfig, secret: '' } },
    { label: 'oversized password', config: { ...validConfig, secret: 'a'.repeat(257) } },
    { label: 'control character in password', config: { ...validConfig, secret: 'x\ny' } },
    { label: 'empty user', config: { ...validConfig, username: '' } },
    { label: 'user with a space', config: { ...validConfig, username: 'a b' } },
    { label: 'cookie name with a separator', config: { ...validConfig, cookieName: 'a;b' } },
    { label: 'null config', config: null },
  ],
  fixtures: {
    valid: {
      body: valid,
      expected: {
        cameras: [
          {
            name: 'attic',
            state: 'disabled',
            fps: null,
            quality: null,
            reconnects: null,
            stalls: null,
          },
          {
            name: 'front',
            state: 'online',
            fps: 10.1,
            quality: 'excellent',
            reconnects: 0,
            stalls: 1,
          },
          {
            name: 'garage',
            state: 'offline',
            fps: 0,
            quality: 'unusable',
            reconnects: 12,
            stalls: 3,
          },
        ],
        counts: { online: 1, offline: 1, disabled: 1, unknown: 0 },
        events: {
          total: 3,
          truncated: false,
          labels: [
            { label: 'person', count: 2 },
            { label: 'car', count: 1 },
          ],
        },
      },
    },
    wrongShape: [
      { label: 'missing cameras', body: {} },
      { label: 'camera without enabled', body: { ...only('a'), config: { cameras: { a: {} } } } },
      { label: 'events is not a list', body: only('a', {}, {}) },
      { label: 'event without a time', body: only('a', {}, [{ label: 'person' }]) },
      { label: 'negative frame rate', body: only('a', { camera_fps: -1 }) },
    ],
    oversized: [
      { label: 'long camera name', body: only('n'.repeat(65)) },
      { label: 'long label', body: only('a', {}, [{ label: 'l'.repeat(65), start_time: 1 }]) },
      {
        label: 'more events than the page size',
        body: only(
          'a',
          {},
          Array.from({ length: 201 }, () => ({ label: 'person', start_time: 1 })),
        ),
      },
      {
        label: 'too many cameras',
        body: {
          ...only('a'),
          config: {
            cameras: Object.fromEntries(
              Array.from({ length: 65 }, (_, index) => [`c${index}`, { enabled: true }]),
            ),
          },
        },
      },
    ],
    echoSecret: (value) => only(value),
  },
});
