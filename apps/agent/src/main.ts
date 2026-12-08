import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { AGENT_CAPACITY_VERSION } from '@homora/shared';
import { createLocalCapacityCollector } from './capacity.js';
import { parseCapacityFile } from './capacity-file.js';
import { createCheckRunner } from './check-runner.js';
import { ConfigurationError, parseChecksFile } from './checks-file.js';
import { collect, collectState } from './docker.js';
import { publish, publishCapacity, publishChecks, publishState, statusOf } from './publish.js';

/** How often due checks are looked for; each check keeps its own interval. */
const CHECK_TICK_MS = 5000;

type Environment = Record<string, string | undefined>;
type Configuration = ReturnType<typeof readConfiguration>;

const flag = (env: Environment, name: string, fallback: 'true' | 'false') => {
  const value = env[name] ?? fallback;
  if (value !== 'true' && value !== 'false') throw new ConfigurationError(`Invalid ${name}.`);
  return value === 'true';
};

/** Reads and validates the whole configuration before anything is sent. */
export function readConfiguration(env: Environment, read = (path: string) => readFileSync(path)) {
  const origin = env.HOMORA_AGENT_ORIGIN;
  const tokenFile = env.HOMORA_AGENT_TOKEN_FILE;
  if (!origin || !tokenFile)
    throw new ConfigurationError('HOMORA_AGENT_ORIGIN and HOMORA_AGENT_TOKEN_FILE are required.');
  const seconds = Number(env.HOMORA_AGENT_INTERVAL ?? '60');
  if (!Number.isInteger(seconds) || seconds < 30 || seconds > 240)
    throw new ConfigurationError('HOMORA_AGENT_INTERVAL must be 30–240 seconds.');
  const docker = flag(env, 'HOMORA_AGENT_DOCKER', 'true');
  const shareState = flag(env, 'HOMORA_AGENT_SHARE_STATE', 'false');
  const checks = env.HOMORA_AGENT_CHECKS_FILE
    ? parseChecksFile(read(env.HOMORA_AGENT_CHECKS_FILE).toString('utf8'))
    : [];
  const mounts = env.HOMORA_AGENT_CAPACITY_FILE
    ? parseCapacityFile(read(env.HOMORA_AGENT_CAPACITY_FILE).toString('utf8'))
    : undefined;
  if (mounts && (seconds < 60 || 3600 % seconds !== 0))
    throw new ConfigurationError(
      'Capacity requires an interval of 60–240 seconds that divides one hour.',
    );
  if (!docker && checks.length === 0 && !mounts)
    throw new ConfigurationError(
      'With HOMORA_AGENT_DOCKER=false, configure at least one check or a capacity file.',
    );
  return {
    origin,
    tokenFile,
    seconds,
    docker,
    shareState,
    socket: env.HOMORA_AGENT_DOCKER_SOCKET ?? '/var/run/docker.sock',
    ca: env.HOMORA_AGENT_CA_FILE ? read(env.HOMORA_AGENT_CA_FILE) : undefined,
    checksCa: env.HOMORA_AGENT_CHECKS_CA_FILE
      ? read(env.HOMORA_AGENT_CHECKS_CA_FILE).toString('utf8')
      : undefined,
    checks,
    mounts,
  };
}

/** One round of publications; each is independent, so one failing never stops the others. */
async function publishCycle(
  config: Configuration,
  token: () => string,
  runner: ReturnType<typeof createCheckRunner> | undefined,
  capacity: ReturnType<typeof createLocalCapacityCollector> | undefined,
) {
  if (config.docker) {
    try {
      await publish(config.origin, token(), await collect(config.socket), config.ca);
    } catch {
      console.error('Docker inventory publication failed; retrying.');
    }
    if (config.shareState)
      try {
        await publishState(config.origin, token(), await collectState(config.socket), config.ca);
      } catch (error) {
        const status = statusOf(error);
        console.error(`Docker state publication failed${status ? ` (${status})` : ''}; retrying.`);
      }
  }
  if (capacity) {
    try {
      const readings = await capacity();
      await publishCapacity(
        config.origin,
        token(),
        {
          version: AGENT_CAPACITY_VERSION,
          observedAt: Date.now(),
          intervalMs: config.seconds * 1000,
          readings,
        },
        config.ca,
      );
    } catch {
      console.error('Capacity publication failed; retrying.');
    }
  }
  if (!runner) return;
  const report = runner.report();
  try {
    await publishChecks(config.origin, token(), report, config.ca);
    runner.accepted(report);
  } catch (error) {
    const status = statusOf(error);
    console.error(`Check results publication failed${status ? ` (${status})` : ''}; retrying.`);
  }
}

async function main() {
  const config = readConfiguration(process.env);
  const token = () => readFileSync(config.tokenFile, 'utf8').trim();
  const runner =
    config.checks.length > 0
      ? createCheckRunner(config.checks, { ca: config.checksCa, log: (line) => console.log(line) })
      : undefined;
  if (runner) {
    console.log(`Running ${config.checks.length} checks.`);
    const timer = setInterval(() => void runner.tick(), CHECK_TICK_MS);
    void runner.tick();
    process.once('SIGTERM', () => clearInterval(timer));
  }
  const capacity = config.mounts ? createLocalCapacityCollector(config.mounts) : undefined;
  for (;;) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- the publish loop runs one cycle at a time
    await publishCycle(config, token, runner, capacity);
    // oxlint-disable-next-line eslint/no-await-in-loop -- the pause between cycles
    await sleep(config.seconds * 1000);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await main();
  } catch (error: unknown) {
    // Configuration messages name fields and entries only; anything else stays generic.
    console.error(
      error instanceof ConfigurationError ? error.message : 'Invalid agent configuration.',
    );
    process.exitCode = 1;
  }
}
