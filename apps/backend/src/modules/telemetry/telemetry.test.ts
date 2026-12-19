import { expect, it, vi } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createApp } from '../../app.js';
import { createTestSession } from '../../test-support/test-auth.js';
import { parseTelemetryConfig } from './telemetry-config.js';
import { createTelemetry } from './telemetry.js';

const KEY = 'phc_0000000000000000000000000000';
const origin = 'http://localhost:5173';

const WITH_PROJECT: NodeJS.ProcessEnv = { HOMORA_POSTHOG_KEY: KEY };

function setup(env = WITH_PROJECT) {
  const database = createDatabase(':memory:');
  const send = vi.fn<typeof fetch>(async () => new Response());
  const telemetry = createTelemetry(getSqliteHandle(database.db), parseTelemetryConfig(env), {
    version: '1.2.3',
    send,
  });
  const { auth, cookie } = createTestSession();
  const app = createApp(database.db, 5173, auth, undefined, [], undefined, { telemetry });
  app.get('/api/test-failure/:id', { config: { access: 'session' } }, async () => {
    throw new TypeError('connect to http://nas.home.lan:8006 as admin failed\n    at 10.0.0.5');
  });
  const request = (method: 'GET' | 'PUT' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url, payload, headers: { cookie, origin } });
  const sent = () =>
    send.mock.calls.map(([, init]) => ({
      raw: String(init?.body),
      ...JSON.parse(String(init?.body)),
    }));
  const close = async () => {
    await app.close();
    database.close();
  };
  return { app, request, send, sent, close };
}

it('sends nothing until a person turns reporting on, and stops when they turn it off', async () => {
  const context = setup();
  try {
    await context.request('GET', '/api/test-failure/1');
    expect((await context.request('GET', '/api/telemetry')).json()).toEqual({
      available: true,
      blocked: false,
      enabled: false,
    });
    expect(context.send).not.toHaveBeenCalled();
    await context.request('PUT', '/api/telemetry', { enabled: true });
    await context.request('GET', '/api/test-failure/1');
    await vi.waitFor(() => expect(context.send).toHaveBeenCalledTimes(1));
    await context.request('PUT', '/api/telemetry', { enabled: false });
    await context.request('POST', '/api/telemetry/errors', { type: 'RangeError', frames: [] });
    expect(context.send).toHaveBeenCalledTimes(1);
  } finally {
    await context.close();
  }
});

it('reports the type, route and code locations of a server failure and none of its text', async () => {
  const context = setup();
  try {
    await context.request('PUT', '/api/telemetry', { enabled: true });
    await context.request('GET', '/api/test-failure/secret-service');
    await context.request('GET', '/api/test-failure/secret-service');
    await vi.waitFor(() => expect(context.send).toHaveBeenCalled());
    expect(context.send).toHaveBeenCalledTimes(1);
    const [event] = context.sent();
    expect(event.raw).not.toMatch(/nas\.home|10\.0\.0\.5|admin|secret-service|\/home\//);
    expect(event.api_key).toBe(KEY);
    expect(event.properties).toMatchObject({
      $process_person_profile: false,
      $geoip_disable: true,
      route: '/api/test-failure/:id',
      homora_version: '1.2.3',
    });
    const [exception] = event.properties.$exception_list;
    expect(exception.type).toBe('TypeError');
    expect(exception.stacktrace.frames.at(-1).filename).toBe(
      'apps/backend/src/modules/telemetry/telemetry.test.ts',
    );
  } finally {
    await context.close();
  }
});

it('keeps only recognised locations of an interface failure', async () => {
  const context = setup();
  try {
    await context.request('PUT', '/api/telemetry', { enabled: true });
    await context.request('POST', '/api/telemetry/errors', {
      type: 'nas.home.lan',
      frames: [
        '    at render (https://homora.example.home/assets/index-Ab1.js:2:30)',
        'open@https://homora.example.home/assets/index-Ab1.js:1:5',
        '    at my-nas.home.lan (https://homora.example.home/private/page:1:1)',
        'not a frame: password=hunter2',
      ],
    });
    await vi.waitFor(() => expect(context.send).toHaveBeenCalled());
    const [event] = context.sent();
    expect(event.raw).not.toMatch(/example\.home|nas\.home|hunter2/);
    const [exception] = event.properties.$exception_list;
    expect(exception.type).toBe('Error');
    expect(exception.stacktrace.frames.map((f: { function: string }) => f.function)).toEqual([
      'open',
      'render',
    ]);
  } finally {
    await context.close();
  }
});

it.each([
  { HOMORA_POSTHOG_KEY: KEY, DO_NOT_TRACK: '1' },
  { HOMORA_POSTHOG_KEY: KEY, HOMORA_TELEMETRY_DISABLED: 'true' },
  { HOMORA_BUILD_POSTHOG_PROJECT: KEY, CI: 'yes' },
  {},
])('stays off whatever was chosen with %o', async (env) => {
  const context = setup(env);
  try {
    const saved = await context.request('PUT', '/api/telemetry', { enabled: true });
    expect(saved.json().enabled).toBe(false);
    await context.request('GET', '/api/test-failure/1');
    expect(context.send).not.toHaveBeenCalled();
  } finally {
    await context.close();
  }
});
