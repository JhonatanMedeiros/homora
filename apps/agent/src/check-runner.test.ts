import { PingUnavailableError, type CheckResult } from '@homora/checks';
import { describe, expect, it, vi } from 'vitest';
import { createCheckRunner, runCheck } from './check-runner.js';
import type { AgentCheck } from './checks-file.js';
import { readConfiguration } from './main.js';

const check = (key: string, extra: Partial<AgentCheck> = {}): AgentCheck => ({
  key,
  name: `Check ${key}`,
  type: 'http',
  address: `https://${key}.lan/secret-path`,
  interval: 60,
  expectedStatus: null,
  match: null,
  ...extra,
});

describe('one check', () => {
  it('reaches private addresses and passes the checks CA', async () => {
    const run = vi.fn(async (): Promise<CheckResult> => ({ httpStatus: 200, latencyMs: 9.6 }));
    await expect(runCheck(check('a', { match: 'ok' }), run, 'PEM')).resolves.toEqual({
      reason: 'responding',
      latencyMs: 10,
      httpStatus: 200,
    });
    expect(run).toHaveBeenCalledWith('https://a.lan/secret-path', true, 'http', 'ok', undefined, {
      ca: 'PEM',
    });
  });

  it('classifies with the expected status and keeps the check outcome', async () => {
    const result = (value: CheckResult) => async () => value;
    expect(
      await runCheck(
        check('a', { expectedStatus: '200' }),
        result({ httpStatus: 302, latencyMs: 1 }),
        undefined,
      ),
    ).toMatchObject({ reason: 'unexpected-status', httpStatus: 302 });
    expect(
      await runCheck(
        check('a', { type: 'tls' }),
        result({
          httpStatus: null,
          latencyMs: 1,
          outcome: { status: 'available', reason: 'cert-expiring' },
          certExpiresAt: 5,
        }),
        undefined,
      ),
    ).toEqual({ reason: 'cert-expiring', latencyMs: 1, certExpiresAt: 5 });
    expect(
      await runCheck(
        check('a', { type: 'tcp' }),
        result({ httpStatus: null, latencyMs: 1 }),
        undefined,
      ),
    ).toEqual({ reason: 'reachable', latencyMs: 1 });
  });

  it('turns failures into reasons without any message', async () => {
    const fail = (error: unknown) => async (): Promise<CheckResult> => {
      throw error;
    };
    expect(await runCheck(check('a'), fail(new Error('ECONNREFUSED 10.0.0.1')), undefined)).toEqual(
      { reason: 'no-response', latencyMs: null },
    );
    expect(
      await runCheck(
        check('a'),
        fail(Object.assign(new Error('blocked'), { code: 'destination-disallowed' })),
        undefined,
      ),
    ).toEqual({ reason: 'destination-blocked', latencyMs: null });
    expect(await runCheck(check('a'), fail(new PingUnavailableError()), undefined)).toEqual({
      reason: 'unchecked',
      latencyMs: null,
    });
  });
});

describe('check runner', () => {
  it('runs each check at its own interval and reports only key, name, type and interval', async () => {
    let time = 1_000_000;
    const run = vi.fn(async (): Promise<CheckResult> => ({ httpStatus: 200, latencyMs: 3 }));
    const runner = createCheckRunner(
      [check('fast', { interval: 30 }), check('slow', { interval: 120, match: 'secret-match' })],
      { run, now: () => time },
    );
    await runner.tick();
    expect(run).toHaveBeenCalledTimes(2);
    time += 30_000;
    await runner.tick();
    expect(run).toHaveBeenCalledTimes(3);
    const report = runner.report();
    expect(report.checks).toEqual([
      { key: 'fast', name: 'Check fast', type: 'http', interval: 30 },
      { key: 'slow', name: 'Check slow', type: 'http', interval: 120 },
    ]);
    expect(report.results).toEqual([
      { key: 'fast', at: 1_030_000, reason: 'responding', latencyMs: 3, httpStatus: 200 },
      { key: 'slow', at: 1_000_000, reason: 'responding', latencyMs: 3, httpStatus: 200 },
    ]);
    const sent = JSON.stringify(report);
    expect(sent).not.toContain('secret-path');
    expect(sent).not.toContain('secret-match');
  });

  it('keeps results until Homora accepts them, and never drops a newer one', async () => {
    let time = 0;
    const runner = createCheckRunner([check('a', { interval: 30 })], {
      run: async () => ({ httpStatus: 200, latencyMs: 1 }),
      now: () => time,
    });
    await runner.tick();
    const first = runner.report();
    time += 30_000;
    await runner.tick();
    runner.accepted(first);
    expect(runner.report().results).toEqual([expect.objectContaining({ at: 30_000 })]);
    runner.accepted(runner.report());
    expect(runner.report().results).toEqual([]);
  });

  it('logs only when a check changes reason, without its address', async () => {
    const lines: string[] = [];
    let time = 0;
    let status = 200;
    const runner = createCheckRunner([check('a', { interval: 30 })], {
      run: async () => ({ httpStatus: status, latencyMs: 1 }),
      now: () => time,
      log: (line) => lines.push(line),
    });
    await runner.tick();
    time += 30_000;
    await runner.tick();
    status = 500;
    time += 30_000;
    await runner.tick();
    expect(lines).toEqual(['Check a (http): responding.', 'Check a (http): error-status.']);
  });

  it('never runs more than five checks at once', async () => {
    let active = 0;
    let peak = 0;
    const runner = createCheckRunner(
      Array.from({ length: 12 }, (_, n) => check(`c${n}`)),
      {
        run: async () => {
          active++;
          peak = Math.max(peak, active);
          await new Promise((resolve) => setTimeout(resolve, 5));
          active--;
          return { httpStatus: 200, latencyMs: 1 };
        },
      },
    );
    await runner.tick();
    expect(peak).toBe(5);
    expect(runner.report().results).toHaveLength(12);
  });
});

describe('configuration', () => {
  const base = { HOMORA_AGENT_ORIGIN: 'https://homora.lan', HOMORA_AGENT_TOKEN_FILE: '/token' };
  const files = (contents: Record<string, string>) => (path: string) =>
    Buffer.from(contents[path] ?? '');

  it('keeps today’s agent working without the new variables', () => {
    expect(readConfiguration(base, files({}))).toMatchObject({
      docker: true,
      shareState: false,
      seconds: 60,
      checks: [],
    });
  });

  it('runs checks without Docker, and refuses a Docker-less agent with nothing to do', () => {
    const checks = JSON.stringify({
      version: 1,
      checks: [{ key: 'a', name: 'A', type: 'tcp', address: 'http://10.0.0.2:22' }],
    });
    expect(
      readConfiguration(
        { ...base, HOMORA_AGENT_DOCKER: 'false', HOMORA_AGENT_CHECKS_FILE: '/checks.json' },
        files({ '/checks.json': checks }),
      ),
    ).toMatchObject({ docker: false, checks: [expect.objectContaining({ key: 'a' })] });
    expect(() => readConfiguration({ ...base, HOMORA_AGENT_DOCKER: 'false' }, files({}))).toThrow(
      'at least one check',
    );
    expect(() => readConfiguration({ ...base, HOMORA_AGENT_DOCKER: 'no' }, files({}))).toThrow(
      'Invalid HOMORA_AGENT_DOCKER',
    );
  });
});
