import type { RegexEngineResult } from './regex-engine';
import { REGEX_TIMEOUT_MS } from './regex-limits';

export type RegexRunCode = 'failed' | 'timeout' | 'cancelled';

/** The worker never started, was stopped, or did not answer in time. */
export class RegexRunError extends Error {
  readonly code: RegexRunCode;
  constructor(code: RegexRunCode) {
    super(code);
    this.name = 'RegexRunError';
    this.code = code;
  }
}

type Request = {
  pattern: string;
  flags: string;
  text: string;
  replacement: string;
};

type Response = { id?: number; result?: RegexEngineResult };

let nextId = 0;

/**
 * Compile and match only inside a new worker. If the worker cannot be constructed, this rejects.
 * It does not run the pattern on the page thread.
 */
export function runRegex(request: Request, signal: AbortSignal): Promise<RegexEngineResult> {
  if (signal.aborted) return Promise.reject(new RegexRunError('cancelled'));
  let worker: Worker;
  try {
    worker = new Worker(new URL('./regex.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return Promise.reject(new RegexRunError('failed'));
  }
  const id = (nextId += 1);
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error: RegexRunError | null, result?: RegexEngineResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      worker.terminate();
      if (error) reject(error);
      else if (result) resolve(result);
    };
    const timer = setTimeout(() => finish(new RegexRunError('timeout')), REGEX_TIMEOUT_MS);
    const onAbort = () => finish(new RegexRunError('cancelled'));
    signal.addEventListener('abort', onAbort);
    worker.addEventListener('error', () => finish(new RegexRunError('failed')));
    worker.addEventListener('message', (event: MessageEvent<Response>) => {
      if (event.data?.id !== id || !event.data.result) return;
      finish(null, event.data.result);
    });
    try {
      // A dedicated worker has no target origin. The second argument is a transfer list.
      // oxlint-disable-next-line unicorn/require-post-message-target-origin
      worker.postMessage({ id, ...request });
    } catch {
      finish(new RegexRunError('failed'));
    }
  });
}
