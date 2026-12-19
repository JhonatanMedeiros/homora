import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { TelemetryStatus } from '@homora/contracts';
import { readSetting, writeSetting } from '../../core/app-settings.js';
import { errorCode, errorType, framesOf, stackLines, type Frame } from './error-report.js';
import type { TelemetryConfig } from './telemetry-config.js';

const ENABLED = 'telemetry.enabled';
/** Random, only tells reports of one installation apart; forgotten when reporting is turned off. */
const INSTALL_ID = 'telemetry.install-id';

const HOUR = 60 * 60_000;
/** A failing loop must not flood the project or its quota. */
const MAX_PER_HOUR = 20;

type Context = { source: 'backend' | 'web'; route?: string };

export type Telemetry = ReturnType<typeof createTelemetry>;

export function createTelemetry(
  sqlite: DatabaseSync,
  config: TelemetryConfig,
  {
    version = 'unknown',
    send = fetch,
    now = Date.now,
  }: { version?: string; send?: typeof fetch; now?: () => number } = {},
) {
  const available = config.projectKey !== undefined;
  const enabled = () => available && !config.blocked && readSetting(sqlite, ENABLED) === 'true';
  const pending = new Set<Promise<unknown>>();
  let windowStart = 0;
  const seen = new Set<string>();

  function admit(fingerprint: string) {
    if (now() - windowStart >= HOUR) {
      windowStart = now();
      seen.clear();
    }
    if (seen.has(fingerprint) || seen.size >= MAX_PER_HOUR) return false;
    seen.add(fingerprint);
    return true;
  }

  function report(type: string, code: string, frames: Frame[], context: Context) {
    const top = frames.at(-1);
    if (!admit([context.source, type, code, context.route, top?.filename, top?.lineno].join('|')))
      return;
    let installId = readSetting(sqlite, INSTALL_ID);
    if (!installId) writeSetting(sqlite, INSTALL_ID, (installId = randomUUID()));
    const request = send(new URL('/i/v0/e/', config.host), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(5_000),
      body: JSON.stringify({
        api_key: config.projectKey,
        event: '$exception',
        distinct_id: installId,
        properties: {
          $process_person_profile: false,
          $geoip_disable: true,
          $exception_level: 'error',
          $exception_list: [
            {
              type,
              value: code,
              mechanism: { handled: false, synthetic: false },
              stacktrace: { type: 'raw', frames },
            },
          ],
          homora_version: version,
          source: context.source,
          ...(context.route && { route: context.route }),
        },
      }),
    })
      // Reporting is best effort: an unreachable or refusing host never affects Homora.
      .catch(() => {})
      .finally(() => pending.delete(request));
    pending.add(request);
  }

  const status = (): TelemetryStatus => ({
    available,
    blocked: config.blocked,
    enabled: enabled(),
  });

  return {
    status,
    setEnabled(value: boolean) {
      writeSetting(sqlite, ENABLED, String(value));
      if (!value) writeSetting(sqlite, INSTALL_ID, '');
      return status();
    },
    /** A failure of the server itself. */
    capture(error: unknown, route?: string) {
      if (!enabled() || !(error instanceof Error)) return;
      report(
        errorType(error.name),
        errorCode((error as NodeJS.ErrnoException).code),
        framesOf(stackLines(error)),
        { source: 'backend', route },
      );
    },
    /** A failure the web interface sent; treated as untrusted like any request body. */
    captureFromWeb({ type, frames }: { type: string; frames: string[] }) {
      if (enabled()) report(errorType(type), '', framesOf(frames), { source: 'web' });
    },
    /** Waits for reports on their way, so a closing process does not cut them. */
    flush: async () => void (await Promise.all(pending)),
  };
}
