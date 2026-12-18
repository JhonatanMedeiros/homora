import { findLast } from '@homora/utils';
import { describe, expect, it, vi } from 'vitest';
import {
  classify,
  createServiceMonitor,
  PingUnavailableError,
  type AgentReading,
} from './monitor.js';
import type { Service } from '@homora/shared';
import type { MonitoringService } from './service-source.js';
import { serviceSignature } from './signature.js';

type Probe = NonNullable<Parameters<typeof createServiceMonitor>[1]>;
type Publish = NonNullable<Parameters<typeof createServiceMonitor>[3]>;

const service = (id: number, url: string): Service => ({
  id,
  name: `Service ${id}`,
  url,
  category: 'Test',
  description: '',
});

const ok = { httpStatus: 200, latencyMs: 12 };

describe('service monitoring', () => {
  it('classifies HTTP status code without treating login or redirect as downtime', () => {
    expect(classify(200)).toEqual({ status: 'available', reason: 'responding' });
    expect(classify(204)).toEqual({ status: 'available', reason: 'responding' });
    expect(classify(302)).toEqual({ status: 'available', reason: 'redirect' });
    expect(classify(401)).toEqual({ status: 'available', reason: 'login-required' });
    expect(classify(403)).toEqual({ status: 'available', reason: 'login-required' });
    expect(classify(404)).toEqual({ status: 'unavailable', reason: 'not-found' });
    expect(classify(418)).toEqual({ status: 'unavailable', reason: 'error-status' });
    expect(classify(503)).toEqual({ status: 'unavailable', reason: 'error-status' });
  });

  it('stores HTTP status code and latency of each check', async () => {
    const codes = [302, 401, 404, 500];
    const monitor = createServiceMonitor(
      async () => codes.map((_, index) => service(index + 1, `https://s${index}.example`)),
      async (url) => ({ httpStatus: codes[Number(url.match(/s(\d)/)?.[1])], latencyMs: 7 }),
    );
    await monitor.run(true);
    const snapshot = monitor.snapshot();
    expect(snapshot[1]).toMatchObject({ reason: 'redirect', httpStatus: 302, latencyMs: 7 });
    expect(snapshot[2]).toMatchObject({ status: 'available', reason: 'login-required' });
    expect(snapshot[3]).toMatchObject({ status: 'unavailable', reason: 'not-found' });
    expect(snapshot[4]).toMatchObject({ status: 'unavailable', reason: 'error-status' });
  });

  it('passes individual opt-in to checker and keeps false for legacy services', async () => {
    const check = vi.fn<Probe>(async () => ok);
    const monitor = createServiceMonitor(
      async () => [
        service(1, 'http://192.168.1.2'),
        { ...service(2, 'http://[fd00::1]'), allowPrivate: true },
      ],
      check,
    );
    await monitor.run(true);
    expect(check).toHaveBeenNthCalledWith(1, 'http://192.168.1.2', false, 'http', null);
    expect(check).toHaveBeenNthCalledWith(2, 'http://[fd00::1]', true, 'http', null);
  });

  it('returns unknown status before execution and caches attempts', async () => {
    let time = 1_800_000_000_000;
    const check = vi.fn<Probe>(async (url: string) => {
      if (url.includes('fail')) throw new Error('connection refused');
      return ok;
    });
    const monitor = createServiceMonitor(
      async () => [service(1, 'https://ok.example'), service(2, 'https://fail.example')],
      check,
      () => time,
    );
    expect(monitor.snapshot()).toEqual({});
    await monitor.run();
    const attempt = new Date(time).toISOString();
    expect(monitor.snapshot()).toEqual({
      1: {
        status: 'available',
        lastAttempt: attempt,
        reason: 'responding',
        httpStatus: 200,
        latencyMs: 12,
      },
      2: {
        status: 'unavailable',
        lastAttempt: attempt,
        reason: 'no-response',
        httpStatus: null,
        latencyMs: null,
      },
    });
    await monitor.run();
    expect(check).toHaveBeenCalledTimes(2);
    time += 60_001;
    await monitor.run();
    expect(check).toHaveBeenCalledTimes(4);
    await monitor.invalidate();
    // Nothing changed in the configuration, so nothing is probed again.
    expect(check).toHaveBeenCalledTimes(4);
  });

  it('on invalidation probes only new or edited services and publishes only on change', async () => {
    let list = [service(1, 'https://a.example'), service(2, 'https://b.example')];
    const check = vi.fn<(url: string) => Promise<typeof ok>>(async () => ok);
    const publish = vi.fn<Publish>();
    const monitor = createServiceMonitor(async () => list, check, Date.now, publish);
    await monitor.run();
    expect(check).toHaveBeenCalledTimes(2);
    expect(publish).toHaveBeenCalledTimes(1);
    // An idle cycle neither probes nor rewrites observations.
    await monitor.run();
    expect(check).toHaveBeenCalledTimes(2);
    expect(publish).toHaveBeenCalledTimes(1);
    list = [list[0]!, service(2, 'https://b2.example'), service(3, 'https://c.example')];
    await monitor.invalidate();
    expect(check.mock.calls.map(([url]) => url)).toEqual([
      'https://a.example',
      'https://b.example',
      'https://b2.example',
      'https://c.example',
    ]);
    expect(publish).toHaveBeenCalledTimes(2);
    list = [list[0]!];
    await monitor.invalidate();
    expect(check).toHaveBeenCalledTimes(4);
    expect(Object.keys(monitor.snapshot())).toEqual(['1']);
    expect(publish).toHaveBeenCalledTimes(3);
  });

  it('isolates repository failures and prunes state for deleted services', async () => {
    let list = [service(1, 'https://ok.example')];
    const monitor = createServiceMonitor(
      async () => list,
      async () => ok,
    );
    await monitor.run();
    list = [];
    await monitor.run(true);
    expect(monitor.snapshot()).toEqual({});
    const unavailable = createServiceMonitor(async () => {
      throw new Error('database unavailable');
    });
    await expect(unavailable.run(true)).resolves.toBeUndefined();
    expect(unavailable.snapshot()).toEqual({});
  });

  it('checks all services, without a fixed limit on quantity', async () => {
    const services = Array.from({ length: 60 }, (_, index) =>
      service(index + 1, `https://service-${index + 1}.example`),
    );
    const check = vi.fn<Probe>(async () => ok);
    const monitor = createServiceMonitor(async () => services, check);
    await monitor.run(true);
    expect(check).toHaveBeenCalledTimes(60);
    expect(Object.values(monitor.snapshot()).every((s) => s.reason === 'responding')).toBe(true);
  });

  it('stops initiating checks when budget is exhausted and starts with oldest in next cycle', async () => {
    let time = 1_800_000_000_000;
    const services = Array.from({ length: 12 }, (_, index) =>
      service(index + 1, `https://service-${index + 1}.example`),
    );
    // Each check "consumes" 10s of clock, so cycle budget is exhausted
    // after the first batch of five in parallel.
    const checked: string[] = [];
    const check = vi.fn<Probe>(async (url: string) => {
      checked.push(url);
      time += 10_000;
      return ok;
    });
    const monitor = createServiceMonitor(
      async () => services,
      check,
      () => time,
    );
    await monitor.run(true);
    const first = checked.length;
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(12);
    const snapshot = monitor.snapshot();
    const unchecked = Object.entries(snapshot).filter(([, s]) => s.reason === 'unchecked');
    expect(unchecked.length).toBe(12 - first);
    const waiting = unchecked.map(([id]) => Number(id));
    checked.length = 0;
    time += 60_001;
    await monitor.run(true);
    // Those left unchecked take precedence over already checked ones.
    expect(checked.length).toBeGreaterThan(0);
    const waitingUrls = new Set(waiting.map((id) => `https://service-${id}.example`));
    expect(checked.every((url) => waitingUrls.has(url))).toBe(true);
  });

  it('maintains previous state of a service while next cycle has not reached it yet', async () => {
    let time = 1_800_000_000_000;
    let code = 200;
    const monitor = createServiceMonitor(
      async () => [service(1, 'https://a.example')],
      async () => ({ httpStatus: code, latencyMs: 3 }),
      () => time,
    );
    await monitor.run(true);
    expect(monitor.snapshot()[1]).toMatchObject({ reason: 'responding' });
    code = 500;
    time += 60_001;
    const run = monitor.run();
    expect(monitor.snapshot()[1]).toMatchObject({ reason: 'responding' });
    await run;
    expect(monitor.snapshot()[1]).toMatchObject({ reason: 'error-status' });
  });

  it('respects per-service check interval and uses 60s when none is defined', async () => {
    let time = 1_800_000_000_000;
    const check = vi.fn<Probe>(async (url: string) => (url ? ok : ok));
    const monitor = createServiceMonitor(
      async () => [
        { ...service(1, 'https://fast.example'), checkInterval: 30 },
        service(2, 'https://default.example'),
        { ...service(3, 'https://slow.example'), checkInterval: 300 },
      ],
      check,
      () => time,
    );
    await monitor.run();
    expect(check).toHaveBeenCalledTimes(3);
    time += 30_000;
    await monitor.run();
    expect(check.mock.calls.slice(3).map(([url]) => url)).toEqual(['https://fast.example']);
    time += 30_000;
    await monitor.run();
    expect(
      check.mock.calls
        .slice(4)
        .map(([url]) => url)
        .sort(),
    ).toEqual(['https://default.example', 'https://fast.example']);
    time += 240_000;
    await monitor.run();
    expect(check.mock.calls.some(([url]) => url === 'https://slow.example')).toBe(true);
    expect(check.mock.calls.filter(([url]) => url === 'https://slow.example')).toHaveLength(2);
  });

  it('passes check type and treats successful ping as available', async () => {
    const check = vi.fn<Probe>(async (_url: string, _private?: boolean, type?: string) =>
      type === 'ping' ? { httpStatus: null, latencyMs: 4 } : ok,
    );
    const monitor = createServiceMonitor(
      async () => [{ ...service(1, 'http://192.168.1.9'), checkType: 'ping', allowPrivate: true }],
      check,
    );
    await monitor.run(true);
    expect(check).toHaveBeenCalledWith('http://192.168.1.9', true, 'ping', null);
    expect(monitor.snapshot()[1]).toMatchObject({
      status: 'available',
      reason: 'reachable',
      httpStatus: null,
      latencyMs: 4,
    });
  });

  it('unanswered ping is unavailable; without ping binary service remains unchecked', async () => {
    let failure: Error = new Error('timeout');
    const monitor = createServiceMonitor(
      async () => [{ ...service(1, 'http://192.168.1.9'), checkType: 'ping' }],
      async () => {
        throw failure;
      },
    );
    await monitor.run(true);
    expect(monitor.snapshot()[1]).toMatchObject({ status: 'unavailable', reason: 'no-response' });
    failure = new PingUnavailableError();
    await monitor.run(true);
    expect(monitor.snapshot()[1]).toMatchObject({ status: 'unknown', reason: 'unchecked' });
  });
});

it('applies an explicit expected status while preserving the default classifier', () => {
  for (const code of [200, 301, 302, 401, 403, 404, 500]) {
    expect(classify(code, String(code)).status).toBe('available');
    expect(classify(code, code === 200 ? '302' : '200')).toEqual({
      status: 'unavailable',
      reason: 'unexpected-status',
    });
  }
  expect(classify(201, '2xx').status).toBe('available');
  expect(classify(302, '3xx').status).toBe('available');
  expect(classify(302)).toEqual({ status: 'available', reason: 'redirect' });
});

it('checks the configured path on the same origin and applies the expectation', async () => {
  const check = vi.fn<Probe>(async () => ({ httpStatus: 302, latencyMs: 10 }));
  const monitor = createServiceMonitor(
    async () => [
      {
        ...service(1, 'https://example.test/link?q=1'),
        checkPath: '/health?full=1',
        expectedStatus: '200',
      },
    ],
    check,
  );
  await monitor.run();
  expect(check).toHaveBeenCalledWith('https://example.test/health?full=1', false, 'http', null);
  expect(monitor.snapshot()[1]).toMatchObject({
    status: 'unavailable',
    reason: 'unexpected-status',
    httpStatus: 302,
    expectedStatus: '200',
  });
});

it('checks the separate target in preference to the link and check path', async () => {
  const check = vi.fn<Probe>(async () => ({ httpStatus: 200, latencyMs: 10 }));
  const monitor = createServiceMonitor(
    async () => [
      {
        ...service(1, 'https://public.example/'),
        checkPath: '/old',
        checkUrl: 'http://192.168.1.10:8080/health',
        allowPrivate: true,
      },
    ],
    check,
  );
  await monitor.run();
  expect(check).toHaveBeenCalledWith('http://192.168.1.10:8080/health', true, 'http', null);
  expect(monitor.snapshot()[1].status).toBe('available');
});

it('preserves old signatures without a target and distinguishes target changes', () => {
  const base = service(1, 'https://example.test');
  expect(serviceSignature(base)).toBe(serviceSignature({ ...base, checkUrl: null }));
  expect(serviceSignature({ ...base, checkUrl: 'http://192.168.1.10/health' })).not.toBe(
    serviceSignature(base),
  );
  expect(serviceSignature({ ...base, checkUrl: 'http://192.168.1.10/health' })).not.toBe(
    serviceSignature({ ...base, checkUrl: 'http://192.168.1.11/health' }),
  );
});

it('rechecks when the TLS exception changes and passes the exception to the probe', async () => {
  let current = { ...service(1, 'https://nas.test'), allowPrivate: true, checkInsecure: false };
  const check = vi.fn<Probe>(async () => ok);
  const monitor = createServiceMonitor(async () => [current], check);
  await monitor.run();
  current = { ...current, checkInsecure: true };
  await monitor.invalidate();
  expect(check).toHaveBeenLastCalledWith('https://nas.test', true, 'http', null, undefined, {
    insecureTls: true,
  });
  expect(check).toHaveBeenCalledTimes(2);
});

it('rechecks eligible services when private trust changes', async () => {
  let ca: { bundle: string; hash: string } | null = null;
  const check = vi.fn<Probe>(async () => ok);
  const monitor = createServiceMonitor(
    async () => [{ ...service(1, 'https://nas.test'), allowPrivate: true }],
    check,
    Date.now,
    undefined,
    undefined,
    () => ca,
  );
  await monitor.run();
  ca = { bundle: 'certificate', hash: 'one' };
  await monitor.invalidate();
  expect(check).toHaveBeenLastCalledWith('https://nas.test', true, 'http', null, undefined, {
    ca: 'certificate',
  });
  ca = null;
  await monitor.invalidate();
  expect(check).toHaveBeenCalledTimes(3);
});

it('reports a blocked separate destination distinctly', async () => {
  const monitor = createServiceMonitor(
    async () => [
      { ...service(1, 'https://public.example'), checkUrl: 'http://192.168.1.10/health' },
    ],
    async () => {
      throw Object.assign(new Error('blocked'), { code: 'destination-disallowed' });
    },
  );
  await monitor.run();
  expect(monitor.snapshot()[1]).toMatchObject({
    status: 'unknown',
    reason: 'destination-blocked',
  });
});

it.each([
  ['a private address without consent', 'http://192.168.1.10', true],
  ['a name that resolves to a private address without consent', 'http://nas.example', true],
  ['the local machine, which is never allowed', 'http://127.0.0.1:9', false],
])('does not count %s as an outage', async (_label, url, privateNetwork) => {
  const monitor = createServiceMonitor(
    async () => [service(1, url)],
    async () => {
      throw Object.assign(new Error('blocked'), {
        code: 'destination-disallowed',
        privateNetwork,
      });
    },
  );
  await monitor.run();
  expect(monitor.snapshot()[1]).toMatchObject({
    status: 'unknown',
    reason: 'destination-blocked',
  });
});

it('keeps counting a public name that resolves to a forbidden address as a failure', async () => {
  const monitor = createServiceMonitor(
    async () => [service(1, 'https://public.example')],
    async () => {
      throw Object.assign(new Error('blocked'), {
        code: 'destination-disallowed',
        privateNetwork: false,
      });
    },
  );
  await monitor.run();
  expect(monitor.snapshot()[1]).toMatchObject({ status: 'unavailable', reason: 'no-response' });
});

const capture = () => {
  const lines: {
    level: 'debug' | 'info' | 'warn' | 'error';
    fields: Record<string, unknown>;
    msg: string;
  }[] = [];
  const log = Object.fromEntries(
    (['debug', 'info', 'warn', 'error'] as const).map((level) => [
      level,
      (fields: Record<string, unknown>, msg: string) => lines.push({ level, fields, msg }),
    ]),
  ) as unknown as import('../../core/logger.js').Log;
  return { lines, log };
};

const failing = (code: string) => async () => {
  throw Object.assign(new Error('Connection failed.'), { code });
};

describe('monitor logging', () => {
  it('logs the raw failure once per state change, not once per check', async () => {
    const { lines, log } = capture();
    let clock = 1_000_000;
    let healthy = true;
    const monitor = createServiceMonitor(
      async () => [service(1, 'https://a.example')],
      async () => {
        if (healthy) return ok;
        throw Object.assign(new Error('Connection failed.'), { code: 'ECONNREFUSED' });
      },
      () => clock,
      undefined,
      undefined,
      undefined,
      log,
    );
    await monitor.run(true);
    healthy = false;
    for (let i = 0; i < 5; i++) {
      clock += 120_000;
      await monitor.run(true);
    }
    const transitions = lines.filter((line) => line.msg.startsWith('service '));
    expect(transitions.map((line) => line.msg)).toEqual([
      'service unknown -> available: responding',
      'service available -> unavailable: no-response',
    ]);
    expect(transitions[1]).toMatchObject({
      level: 'warn',
      fields: { service: 1, errorCode: 'ECONNREFUSED', errorMessage: 'Connection failed.' },
    });
    expect(monitor.lastFailure(1)).toEqual({ code: 'ECONNREFUSED', message: 'Connection failed.' });
    // The public reason is unchanged.
    expect(monitor.snapshot()[1]).toMatchObject({ status: 'unavailable', reason: 'no-response' });
    healthy = true;
    clock += 120_000;
    await monitor.run(true);
    expect(findLast(lines, (line) => line.msg.startsWith('service '))).toMatchObject({
      level: 'info',
      msg: 'service unavailable -> available: responding',
    });
    expect(monitor.lastFailure(1)).toBeUndefined();
  });

  it('warns once when most monitors fail for the same reason, and again only if it changes', async () => {
    const { lines, log } = capture();
    let check: () => Promise<{ httpStatus: number; latencyMs: number }> = failing(
      'ENOTFOUND',
    ) as never;
    const monitor = createServiceMonitor(
      async () => [1, 2, 3, 4].map((id) => service(id, `https://s${id}.example`)),
      () => check(),
      undefined,
      undefined,
      undefined,
      undefined,
      log,
    );
    await monitor.run(true);
    await monitor.run(true);
    const systemic = lines.filter((line) => line.msg.startsWith('systemic'));
    expect(systemic).toHaveLength(1);
    expect(systemic[0]).toMatchObject({
      level: 'warn',
      fields: { reason: 'ENOTFOUND', failing: 4, measured: 4 },
    });
    expect(lines.some((line) => line.level === 'debug' && line.msg === 'monitor cycle')).toBe(true);
    check = async () => ok;
    await monitor.run(true);
    expect(lines.at(-1)?.msg).toBe('systemic monitoring failure cleared');
  });

  it('does not call a single failing service a systemic failure', async () => {
    const { lines, log } = capture();
    const monitor = createServiceMonitor(
      async () => [1, 2, 3, 4].map((id) => service(id, `https://s${id}.example`)),
      async (url) => {
        if (url.includes('s1')) throw new Error('Connection failed.');
        return ok;
      },
      undefined,
      undefined,
      undefined,
      undefined,
      log,
    );
    await monitor.run(true);
    expect(lines.some((line) => line.msg.startsWith('systemic'))).toBe(false);
  });

  it('logs a failure to read the services and records when the last cycle finished', async () => {
    const { lines, log } = capture();
    let fail = true;
    const monitor = createServiceMonitor(
      async () => {
        if (fail) throw new Error('database is locked');
        return [];
      },
      undefined,
      () => 42,
      undefined,
      undefined,
      undefined,
      log,
    );
    await monitor.run(true);
    expect(lines[0]).toMatchObject({ level: 'error' });
    expect(monitor.health().lastCycleAt).toBeNull();
    fail = false;
    await monitor.run(true);
    expect(monitor.health().lastCycleAt).toBe(42);
  });
});

it('preserves a measurement when only an unused card link changes', async () => {
  let current = { ...service(1, 'https://one.example'), checkUrl: 'http://192.168.1.10/health' };
  const check = vi.fn<Probe>(async () => ok);
  const monitor = createServiceMonitor(async () => [current], check);
  await monitor.run();
  const previous = monitor.snapshot()[1];
  current = { ...current, url: 'https://two.example' };
  await monitor.run();
  expect(monitor.snapshot()[1]).toEqual(previous);
  expect(check).toHaveBeenCalledTimes(1);
});

it('isolates a target missing both a link and check URL', async () => {
  const check = vi.fn<Probe>(async () => ok);
  const monitor = createServiceMonitor(
    async () => [
      { ...service(1, 'https://one.example'), url: null },
      service(2, 'https://two.example'),
    ],
    check,
  );
  await monitor.run();
  expect(monitor.snapshot()[1].status).toBe('unavailable');
  expect(monitor.snapshot()[2].status).toBe('available');
});

const agentService = (id: number) => ({
  ...service(id, ''),
  url: null,
  checkType: 'http' as const,
  agentSourceId: 'branch',
});

/** A monitor whose one service is fed by an agent; the test changes the clock and readings. */
function agentMonitor() {
  const state = {
    time: 1_800_000_000_000,
    readings: new Map<number, AgentReading>([[1, { kind: 'none' }]]),
    maintenance: new Set<number>(),
  };
  const check = vi.fn<() => Promise<typeof ok>>(() => Promise.resolve(ok));
  const publish = vi.fn<() => void>();
  const monitor = createServiceMonitor(
    () => Promise.resolve([agentService(1)]),
    check,
    () => state.time,
    publish,
    () => state.maintenance,
    undefined,
    undefined,
    () => state.readings,
  );
  return { state, check, publish, monitor };
}

it('records each new agent report once, never probes, and stays unknown without one', async () => {
  const { state, check, publish, monitor } = agentMonitor();
  await monitor.run(true);
  expect(monitor.snapshot()[1]).toMatchObject({ status: 'unknown', reason: 'unchecked' });
  const receivedAt = state.time - 5000;
  state.readings = new Map([
    [1, { kind: 'result', reason: 'cert-invalid', latencyMs: 30, httpStatus: null, receivedAt }],
  ]);
  await monitor.run();
  expect(monitor.snapshot()[1]).toEqual({
    status: 'unavailable',
    reason: 'cert-invalid',
    lastAttempt: new Date(receivedAt).toISOString(),
    httpStatus: null,
    latencyMs: 30,
  });
  const published = publish.mock.calls.length;
  state.time += 10_000;
  await monitor.run();
  // The same report is not a new observation.
  expect(publish).toHaveBeenCalledTimes(published);
  state.maintenance = new Set([1]);
  await monitor.run();
  expect(monitor.snapshot()[1]).toMatchObject({ status: 'unknown', reason: 'maintenance' });
  state.maintenance = new Set();
  state.readings = new Map([[1, { kind: 'silent' }]]);
  await monitor.run();
  // Silence keeps the last observation time: it is not a check and opens no incident here.
  expect(monitor.snapshot()[1]).toMatchObject({
    status: 'unknown',
    reason: 'unchecked',
    lastAttempt: new Date(receivedAt).toISOString(),
  });
  expect(check).not.toHaveBeenCalled();
});

/** A window opens at `start`; the clock-aware lookup answers for any past instant. */
function windowed(endsAt: () => number) {
  const state = {
    time: 1_800_000_000_000,
    readings: new Map<number, AgentReading>([[1, { kind: 'none' }]]),
  };
  const start = state.time;
  const publish = vi.fn<(services: unknown, states: Record<number, { status: string }>) => void>();
  const monitor = createServiceMonitor(
    () => Promise.resolve([agentService(1)]),
    vi.fn<() => Promise<typeof ok>>(() => Promise.resolve(ok)),
    () => state.time,
    publish,
    (at) => (at >= start && at < endsAt() ? new Set([1]) : new Set<number>()),
    undefined,
    undefined,
    () => state.readings,
  );
  return { state, start, publish, monitor };
}
const report = (reason: 'error-status' | 'responding', receivedAt: number): AgentReading => ({
  kind: 'result',
  reason,
  latencyMs: 10,
  httpStatus: reason === 'responding' ? 200 : 503,
  receivedAt,
});
const everPublished = (publish: ReturnType<typeof windowed>['publish']) =>
  publish.mock.calls.flatMap(([, states]) => Object.values(states).map((s) => s.status));

describe('agent reading received during maintenance', () => {
  it.each(['error-status', 'responding'] as const)(
    'does not settle a %s report after the window ends',
    async (reason) => {
      const start0 = 1_800_000_000_000;
      const { state, publish, monitor } = windowed(() => start0 + 60_000);
      await monitor.run(true);
      state.time = start0 + 30_000;
      state.readings = new Map([[1, report(reason, start0 + 30_000)]]);
      await monitor.run();
      expect(monitor.snapshot()[1]).toMatchObject({ status: 'unknown', reason: 'maintenance' });
      // The window is over; the report is still fresh for a 120 s interval but was not a valid
      // sample of the service.
      state.time = start0 + 70_000;
      await monitor.run();
      expect(monitor.snapshot()[1]?.status).toBe('unknown');
      expect(everPublished(publish)).not.toContain('unavailable');
      expect(everPublished(publish)).not.toContain('available');
      // The first report after the window counts.
      state.time = start0 + 80_000;
      state.readings = new Map([[1, report('error-status', start0 + 75_000)]]);
      await monitor.run();
      expect(monitor.snapshot()[1]).toMatchObject({
        status: 'unavailable',
        lastAttempt: new Date(start0 + 75_000).toISOString(),
      });
    },
  );

  it('forgets nothing across a restart: a new monitor ignores the in-window report too', async () => {
    const start0 = 1_800_000_000_000;
    const restarted = windowed(() => start0 + 60_000);
    restarted.state.time = start0 + 70_000;
    restarted.state.readings = new Map([[1, report('error-status', start0 + 30_000)]]);
    await restarted.monitor.run(true);
    expect(restarted.monitor.snapshot()[1]?.status).toBe('unknown');
    expect(everPublished(restarted.publish)).not.toContain('unavailable');
  });

  it('honours a window ended early: reports before the early end stay out, later ones count', async () => {
    let end = 1_800_000_060_000;
    const { state, start, monitor } = windowed(() => end);
    await monitor.run(true);
    state.time = start + 20_000;
    state.readings = new Map([[1, report('error-status', start + 20_000)]]);
    await monitor.run();
    // The person ends the window early.
    end = start + 25_000;
    state.time = start + 40_000;
    await monitor.run();
    expect(monitor.snapshot()[1]?.status).toBe('unknown');
    state.time = start + 50_000;
    state.readings = new Map([[1, report('error-status', start + 45_000)]]);
    await monitor.run();
    expect(monitor.snapshot()[1]?.status).toBe('unavailable');
  });
});

const monitored = (
  id: number,
  fields: Partial<MonitoringService> & Pick<MonitoringService, 'checkUrl'>,
): MonitoringService => ({
  id,
  name: `Monitor ${id}`,
  url: null,
  allowPrivate: false,
  checkInsecure: false,
  checkType: 'http',
  checkInterval: 60,
  expectedStatus: null,
  checkPath: null,
  checkMatch: null,
  ...fields,
});

const fail: Probe = async (url) => {
  if (url.includes('ok.example')) return ok;
  throw new Error('connection refused');
};

describe('connectivity hold', () => {
  it('holds public failures while the reference is down, and checks that reference only once extra', async () => {
    let time = 1_800_000_000_000;
    let list = [monitored(1, { checkUrl: 'http://wan.example', connectivityReference: true })];
    const check = vi.fn<Probe>(fail);
    const monitor = createServiceMonitor(
      async () => list,
      check,
      () => time,
    );
    await monitor.run(true);
    expect(monitor.snapshot()[1]).toMatchObject({ status: 'unavailable', reason: 'no-response' });
    expect(check).toHaveBeenCalledTimes(1);

    time += 10_000;
    list = [
      list[0]!,
      monitored(2, { url: 'https://app.example', checkUrl: null }),
      monitored(3, { url: 'https://other.example', checkUrl: null }),
    ];
    await monitor.run();
    expect(check.mock.calls.filter(([url]) => url === 'http://wan.example')).toHaveLength(2);
    expect(monitor.snapshot()[1]).toMatchObject({ status: 'unavailable', reason: 'no-response' });
    expect(monitor.snapshot()[2]).toMatchObject({
      status: 'unknown',
      reason: 'connectivity-lost',
    });
    expect(monitor.snapshot()[3]).toMatchObject({
      status: 'unknown',
      reason: 'connectivity-lost',
    });
  });

  it('still opens the failure of a private target when only a public reference is down', async () => {
    let time = 1_800_000_000_000;
    let list: MonitoringService[] = [
      monitored(1, { checkUrl: 'http://wan.example', connectivityReference: true }),
    ];
    const check = vi.fn<Probe>(fail);
    const monitor = createServiceMonitor(
      async () => list,
      check,
      () => time,
    );
    await monitor.run(true);
    time += 10_000;
    list = [list[0]!, monitored(2, { url: 'http://192.168.1.50', checkUrl: null })];
    await monitor.run();
    expect(check.mock.calls.filter(([url]) => url === 'http://wan.example')).toHaveLength(1);
    expect(monitor.snapshot()[2]).toMatchObject({ status: 'unavailable', reason: 'no-response' });
  });

  it('checks a reference once in the cycle even when its extra check starts first', async () => {
    const time = 1_800_000_000_000;
    const check = vi.fn<Probe>(fail);
    const monitor = createServiceMonitor(
      async () => [
        monitored(2, { url: 'https://app.example', checkUrl: null }),
        monitored(3, { url: 'https://other.example', checkUrl: null }),
        monitored(1, { checkUrl: 'http://wan.example', connectivityReference: true }),
      ],
      check,
      () => time,
    );
    await monitor.run(true);
    expect(check.mock.calls.filter(([url]) => url === 'http://wan.example')).toHaveLength(1);
    expect(check).toHaveBeenCalledTimes(3);
    expect(monitor.snapshot()[2]).toMatchObject({ status: 'unknown', reason: 'connectivity-lost' });
    expect(monitor.snapshot()[3]).toMatchObject({ status: 'unknown', reason: 'connectivity-lost' });
    expect(monitor.snapshot()[1]).toMatchObject({ status: 'unavailable', reason: 'no-response' });
  });

  it('leaves a real public failure alone while the reference is healthy', async () => {
    const check = vi.fn<Probe>(fail);
    const monitor = createServiceMonitor(
      async () => [
        monitored(1, { checkUrl: 'http://ok.example', connectivityReference: true }),
        monitored(2, { url: 'https://app.example', checkUrl: null }),
      ],
      check,
      // A frozen clock: the reference result and the failure it explains share one instant. On the
      // real clock a millisecond can pass between them, and the reference is then checked again.
      () => 1_800_000_000_000,
    );
    await monitor.run(true);
    expect(check).toHaveBeenCalledTimes(2);
    expect(monitor.snapshot()[1]).toMatchObject({ status: 'available' });
    expect(monitor.snapshot()[2]).toMatchObject({ status: 'unavailable', reason: 'no-response' });
  });

  it('makes no extra check and does not hold when no reference is marked', async () => {
    const check = vi.fn<Probe>(fail);
    const monitor = createServiceMonitor(
      async () => [
        monitored(1, { checkUrl: 'http://wan.example' }),
        monitored(2, { url: 'https://app.example', checkUrl: null }),
      ],
      check,
    );
    await monitor.run(true);
    expect(check).toHaveBeenCalledTimes(2);
    expect(monitor.snapshot()[1]).toMatchObject({ status: 'unavailable', reason: 'no-response' });
    expect(monitor.snapshot()[2]).toMatchObject({ status: 'unavailable', reason: 'no-response' });
  });

  it('does not hold an agent-fed monitor', async () => {
    const check = vi.fn<Probe>(fail);
    const receivedAt = 1_800_000_000_000;
    const monitor = createServiceMonitor(
      async () => [
        agentService(1),
        monitored(2, { checkUrl: 'http://wan.example', connectivityReference: true }),
      ],
      check,
      () => receivedAt,
      undefined,
      undefined,
      undefined,
      undefined,
      () =>
        new Map([
          [
            1,
            {
              kind: 'result' as const,
              reason: 'cert-invalid' as const,
              latencyMs: 30,
              httpStatus: null,
              receivedAt,
            },
          ],
        ]),
    );
    await monitor.run(true);
    expect(check).toHaveBeenCalledTimes(1);
    expect(monitor.snapshot()[1]).toMatchObject({ status: 'unavailable', reason: 'cert-invalid' });
    expect(monitor.snapshot()[2]).toMatchObject({ status: 'unavailable', reason: 'no-response' });
  });

  it('logs once while failures are held because a reference is down', async () => {
    const { lines, log } = capture();
    let time = 1_800_000_000_000;
    let healthy = false;
    const reference = monitored(1, {
      checkUrl: 'http://wan.example',
      connectivityReference: true,
    });
    const targets = [2, 3, 4].map((id) =>
      monitored(id, { url: `https://app-${id}.example`, checkUrl: null }),
    );
    const monitor = createServiceMonitor(
      async () => [reference, ...targets],
      async () => {
        if (healthy) return ok;
        throw new Error('connection refused');
      },
      () => time,
      undefined,
      undefined,
      undefined,
      log,
    );
    await monitor.run(true);
    time += 10_000;
    await monitor.run(true);
    const systemic = lines.filter((line) => line.msg.startsWith('systemic'));
    expect(systemic).toHaveLength(1);
    expect(systemic[0]?.msg).toBe(
      'systemic monitoring failure: holding 3 failures because a connectivity reference is down',
    );
    healthy = true;
    time += 10_000;
    await monitor.run(true);
    expect(lines.filter((line) => line.msg.startsWith('systemic')).map((line) => line.msg)).toEqual(
      [
        'systemic monitoring failure: holding 3 failures because a connectivity reference is down',
        'systemic monitoring failure cleared',
      ],
    );
  });
});
