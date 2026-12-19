import { telemetry } from '@homora/contracts';
import { api } from '@/lib/api-client';

/** A render loop or a failing poll repeats itself; a few reports per page load say enough. */
const MAX_PER_LOAD = 10;
const seen = new Set<string>();

/**
 * Hands an error to Homora's own server, which drops it unless error reports are on (ADR 0069).
 * The browser never talks to PostHog, and the message stays here.
 */
export function reportError(failure: unknown) {
  if (!(failure instanceof Error)) return;
  const stack = failure.stack ?? '';
  const at = failure.message ? stack.indexOf(failure.message) : -1;
  const frames = (at < 0 ? stack : stack.slice(at + failure.message.length))
    .split('\n')
    .filter((line) => /:\d+:\d+\)?$/.test(line))
    .slice(0, 50)
    .map((line) => line.slice(0, 500));
  const key = `${failure.name}|${frames[0] ?? ''}`;
  if (seen.size >= MAX_PER_LOAD || seen.has(key)) return;
  seen.add(key);
  // A report that cannot be delivered must not become another error.
  void api
    .request(telemetry.report, { body: { type: failure.name.slice(0, 100), frames } })
    .catch(() => {});
}

export function watchErrors() {
  window.addEventListener('error', (event) => reportError(event.error));
  window.addEventListener('unhandledrejection', (event) => reportError(event.reason));
}
