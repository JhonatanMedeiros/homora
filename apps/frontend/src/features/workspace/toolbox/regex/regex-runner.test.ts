import { afterEach, expect, it, vi } from 'vitest';
import { matchRegex } from './regex-engine';
import { runRegex } from './regex-runner';

afterEach(() => {
  vi.unstubAllGlobals();
});

const request = {
  pattern: '(?<port>\\d+)',
  flags: 'g',
  text: 'port 8080',
  replacement: '[$<port>]',
};

it('does not match on this thread when the worker cannot start', async () => {
  vi.stubGlobal('Worker', function UnavailableWorker() {
    throw new Error('unavailable');
  });
  const signal = new AbortController().signal;
  await expect(runRegex(request, signal)).rejects.toMatchObject({ code: 'failed' });
});

it('ignores a stale reply, then accepts the matching id', async () => {
  vi.stubGlobal(
    'Worker',
    class {
      listeners = new Map<string, ((event: { data: unknown }) => void)[]>();
      terminate() {}
      addEventListener(type: string, listener: (event: { data: unknown }) => void) {
        const list = this.listeners.get(type) ?? [];
        list.push(listener);
        this.listeners.set(type, list);
      }
      postMessage(data: {
        id: number;
        pattern: string;
        flags: string;
        text: string;
        replacement: string;
      }) {
        const result = matchRegex({ ...data, deadline: Date.now() + 5_000 });
        for (const listener of this.listeners.get('message') ?? []) {
          listener({ data: { id: data.id - 1, result: { ok: true, preview: 'STALE' } } });
          listener({ data: { id: data.id, result } });
        }
      }
    },
  );
  const result = await runRegex(request, new AbortController().signal);
  if (!result.ok) throw new Error(result.error);
  expect(result.preview).toBe('port [8080]');
});

it('stops a worker that does not answer and can run again', async () => {
  let calls = 0;
  vi.stubGlobal(
    'Worker',
    class {
      listeners = new Map<string, ((event: { data: unknown }) => void)[]>();
      terminated = false;
      terminate() {
        this.terminated = true;
      }
      addEventListener(type: string, listener: (event: { data: unknown }) => void) {
        const list = this.listeners.get(type) ?? [];
        list.push(listener);
        this.listeners.set(type, list);
      }
      postMessage(data: {
        id: number;
        pattern: string;
        flags: string;
        text: string;
        replacement: string;
      }) {
        calls += 1;
        if (calls === 1 || this.terminated) return;
        const result = matchRegex({ ...data, deadline: Date.now() + 5_000 });
        for (const listener of this.listeners.get('message') ?? []) {
          listener({ data: { id: data.id, result } });
        }
      }
    },
  );
  await expect(runRegex(request, new AbortController().signal)).rejects.toMatchObject({
    code: 'timeout',
  });
  const again = await runRegex({ ...request, text: 'port 443' }, new AbortController().signal);
  if (!again.ok) throw new Error(again.error);
  expect(again.preview).toBe('port [443]');
});

it('terminates the worker when the run is cancelled', async () => {
  let terminated = false;
  vi.stubGlobal(
    'Worker',
    class {
      terminate() {
        terminated = true;
      }
      addEventListener() {}
      postMessage() {}
    },
  );
  const controller = new AbortController();
  const pending = runRegex(request, controller.signal);
  controller.abort();
  await expect(pending).rejects.toMatchObject({ code: 'cancelled' });
  expect(terminated).toBe(true);
});
