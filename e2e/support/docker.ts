import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:net';
import { promisify } from 'node:util';
import { e2eImage } from './image.js';

const run = promisify(execFile);

/** Built by `pnpm test:e2e:build`, one tag per checkout; CI names the image it has just built. */
export const IMAGE = e2eImage();
/** Marks everything the tests create, so an interrupted run can be cleaned up. */
export const LABEL = 'homora.e2e=true';
/** Names the run that created a resource: the process id of its Playwright runner. */
export const RUN_LABEL = 'homora.e2e.run';

/**
 * Set by the global setup in the runner and inherited by its workers, so that two runs on one
 * machine (another worktree's, say) neither share a network nor remove each other's containers.
 */
export function currentRun(): string {
  const id = process.env.HOMORA_E2E_RUN;
  if (!id) throw new Error('HOMORA_E2E_RUN is not set: run the tests through the global setup.');
  return id;
}

/** The labels every container, volume and network of this run carries. */
export const runLabels = (id = currentRun()) => ['--label', LABEL, '--label', `${RUN_LABEL}=${id}`];

/**
 * One bridge for the whole run: creating or removing a Docker network while another worker's
 * browser is open changes host IPv4 addresses on Linux, making Chromium abort in-flight requests
 * with net::ERR_NETWORK_CHANGED.
 */
export const runNetwork = (id = currentRun()) => `homora-e2e-${id}`;

export async function docker(...args: string[]) {
  return (await run('docker', args)).stdout.trim();
}

export type Instance = {
  /** Origin the browser opens. */
  url: string;
  /** Name of a container on the same network that answers HTTP on port 8000. */
  targetHost: string;
  /** Name of the Homora container. */
  name: string;
  stopTarget(): Promise<void>;
  /** The HTTP status the target answers from now on. */
  setTargetStatus(status: number): Promise<void>;
  restart(): Promise<void>;
  logs(): Promise<string>;
  stop(): Promise<void>;
};

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });

/** nginx answers before the API is up, so the API health route is what says Homora is ready. */
async function waitUntilReady(url: string, deadline = Date.now() + 30_000): Promise<void> {
  const response = await fetch(`${url}/api/health`).catch(() => null);
  if (response?.ok) return;
  if (Date.now() > deadline) throw new Error(`Homora did not become ready at ${url}.`);
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 200);
  });
  return waitUntilReady(url, deadline);
}

/** Answers 200 until `/__status/<code>` changes what every other path returns. */
const TARGET = `let status = 200;
require('node:http').createServer((request, response) => {
  const change = /^\\/__status\\/(\\d{3})$/.exec(request.url);
  if (change) status = Number(change[1]);
  response.writeHead(change ? 200 : status);
  response.end('ok');
}).listen(8000)`;

type Names = { name: string; targetHost: string; port: number; url: string };

/** The target answers HTTP on port 8000; Homora reaches it by container name on the network. */
async function startContainers({ name, targetHost, port, url }: Names, monitoringTarget: boolean) {
  const label = runLabels();
  const network = runNetwork();
  await docker('volume', 'create', ...label, name);
  if (monitoringTarget)
    await docker(
      'run',
      '-d',
      ...label,
      '--name',
      targetHost,
      '--network',
      network,
      IMAGE,
      'node',
      '-e',
      TARGET,
    );
  await docker(
    'run',
    '-d',
    ...label,
    '--name',
    name,
    '--network',
    network,
    '-p',
    `127.0.0.1:${port}:8080`,
    '-e',
    `HOMORA_ALLOWED_ORIGINS=${url}`,
    '-v',
    `${name}:/app/data`,
    IMAGE,
  );
}

/**
 * A Homora container with an empty volume on the shared network, optionally with an HTTP target
 * the monitoring tests can stop. Docker's address range is private, which is why a service must
 * allow private networks to monitor the target.
 */
export async function startInstance(monitoringTarget = false): Promise<Instance> {
  const name = `homora-e2e-${randomUUID().slice(0, 8)}`;
  const targetHost = `${name}-target`;
  const port = await freePort();
  // The API accepts requests only from its own origin, which includes the published port.
  const url = `http://localhost:${port}`;
  const stop = async () => {
    await docker('rm', '-f', '-v', name, ...(monitoringTarget ? [targetHost] : [])).catch(
      () => null,
    );
    await docker('volume', 'rm', name).catch(() => null);
  };
  try {
    await startContainers({ name, targetHost, port, url }, monitoringTarget);
    await waitUntilReady(url);
  } catch (error) {
    await stop();
    throw error;
  }
  return {
    url,
    targetHost,
    name,
    stopTarget: async () => void (await docker('stop', targetHost)),
    setTargetStatus: async (status) =>
      void (await docker(
        'exec',
        targetHost,
        'node',
        '-e',
        `fetch('http://localhost:8000/__status/${Number(status)}').then((r) => process.exit(r.ok ? 0 : 1))`,
      )),
    restart: async () => {
      await docker('restart', name);
      await waitUntilReady(url);
    },
    logs: () => docker('logs', name),
    stop,
  };
}
