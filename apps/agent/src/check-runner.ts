import { checkService, classify, PingUnavailableError, type CheckResult } from '@homora/checks';
import {
  AGENT_CHECKS_VERSION,
  type AgentCheckReason,
  type AgentCheckResult,
  type AgentChecksReport,
} from '@homora/shared';
import type { AgentCheck } from './checks-file.js';

/** The engine's concurrency in Homora: the agent never runs more checks at once. */
const MAX_CONCURRENT = 5;

type Check = typeof checkService;
type Log = (message: string) => void;

/** Reduces a check to the reason Homora understands; the state follows from it on the server. */
export async function runCheck(
  check: AgentCheck,
  run: Check,
  ca?: string,
): Promise<Omit<AgentCheckResult, 'key' | 'at'>> {
  let result: CheckResult;
  try {
    // Private addresses are what the agent is for; its operator chose every target (ADR 0045).
    result = await run(
      check.address,
      true,
      check.type,
      check.match,
      undefined,
      ca ? { ca } : undefined,
    );
  } catch (error) {
    const reason: AgentCheckReason =
      error instanceof PingUnavailableError
        ? 'unchecked'
        : (error as { code?: unknown }).code === 'destination-disallowed'
          ? 'destination-blocked'
          : 'no-response';
    return { reason, latencyMs: null };
  }
  const reason =
    result.outcome?.reason ??
    (result.httpStatus === null
      ? 'reachable'
      : classify(result.httpStatus, check.expectedStatus).reason);
  return {
    // Every reason a check produces is one Homora accepts; anything else would be a bug here.
    reason: reason as AgentCheckReason,
    latencyMs: Math.max(0, Math.round(result.latencyMs)),
    ...(result.httpStatus === null ? {} : { httpStatus: result.httpStatus }),
    ...(result.certExpiresAt ? { certExpiresAt: result.certExpiresAt } : {}),
  };
}

/** Works through `queue` with at most `limit` items in flight. */
async function drain<T>(queue: T[], limit: number, work: (item: T) => Promise<void>) {
  const worker = async (): Promise<void> => {
    const item = queue.shift();
    if (item === undefined) return;
    await work(item);
    return worker();
  };
  await Promise.all(Array.from({ length: Math.min(limit, queue.length) }, worker));
}

/**
 * Runs each check at its own interval and keeps the newest result per key until Homora accepts
 * it. Logs only key, type and reason, when a check changes reason.
 */
export function createCheckRunner(
  checks: AgentCheck[],
  options: { run?: Check; now?: () => number; ca?: string; log?: Log } = {},
) {
  const { run = checkService, now = Date.now, ca, log = () => {} } = options;
  const due = new Map(checks.map((check) => [check.key, 0]));
  const pending = new Map<string, AgentCheckResult>();
  const last = new Map<string, AgentCheckReason>();
  let running: Promise<void> | undefined;

  async function tick() {
    if (running) return running;
    running = (async () => {
      const start = now();
      const queue = checks.filter((check) => (due.get(check.key) ?? 0) <= start);
      await drain(queue, MAX_CONCURRENT, async (check) => {
        const at = now();
        due.set(check.key, at + check.interval * 1000);
        const result = await runCheck(check, run, ca);
        pending.set(check.key, { key: check.key, at, ...result });
        if (last.get(check.key) !== result.reason)
          log(`Check ${check.key} (${check.type}): ${result.reason}.`);
        last.set(check.key, result.reason);
      });
    })();
    try {
      await running;
    } finally {
      running = undefined;
    }
  }

  return {
    tick,
    /** What to send now: the catalogue, and the results Homora has not accepted yet. */
    report(): AgentChecksReport {
      return {
        version: AGENT_CHECKS_VERSION,
        checks: checks.map(({ key, name, type, interval }) => ({ key, name, type, interval })),
        results: [...pending.values()],
      };
    },
    /** Homora accepted this report: drop what it carried, unless a newer result replaced it. */
    accepted(report: AgentChecksReport) {
      for (const result of report.results)
        if (pending.get(result.key)?.at === result.at) pending.delete(result.key);
    },
  };
}
