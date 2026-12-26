import { docker, IMAGE, LABEL, RUN_LABEL, runLabels, runNetwork, startInstance } from './docker.js';
import { isLive } from './runs.js';

const lines = (output: string) => output.split('\n').filter(Boolean);

/** Lists one kind of labeled resource as `[id, run]` pairs. */
async function labeled(kind: 'container' | 'volume' | 'network') {
  const id = kind === 'volume' ? '{{.Name}}' : '{{.ID}}';
  const output = await docker(
    kind,
    'ls',
    ...(kind === 'container' ? ['-a'] : []),
    '--filter',
    `label=${LABEL}`,
    '--format',
    `${id} {{.Label "${RUN_LABEL}"}}`,
  );
  return lines(output).map((line) => line.split(' ') as [string, string | undefined]);
}

/**
 * Removes what the chosen runs created. Containers go first, because a volume or network in use
 * cannot be removed.
 */
async function remove(chosen: (run: string | undefined) => boolean) {
  const pick = async (kind: 'container' | 'volume' | 'network') =>
    (await labeled(kind)).filter(([, run]) => chosen(run)).map(([id]) => id);
  const containers = await pick('container');
  if (containers.length > 0) await docker('rm', '-f', '-v', ...containers);
  const volumes = await pick('volume');
  if (volumes.length > 0) await docker('volume', 'rm', ...volumes);
  const networks = await pick('network');
  if (networks.length > 0) await docker('network', 'rm', ...networks);
}

/**
 * Names this run after the runner's process id, removes what runs that are no longer alive left
 * behind (never another live run's containers), fails early when the image is missing, creates the
 * single Docker network shared by the run's isolated containers and warms the image up.
 */
export default async function globalSetup() {
  if (!(await docker('image', 'ls', '--quiet', IMAGE))) {
    throw new Error(`Image ${IMAGE} not found. Build it with "bun run test:e2e:build".`);
  }
  const run = String(process.pid);
  process.env.HOMORA_E2E_RUN = run;
  await remove((owner) => owner === run || !owner || !isLive(owner));
  await docker('network', 'create', ...runLabels(run), runNetwork(run));
  const teardown = () => remove((owner) => owner === run);
  // The first container of a freshly loaded image reads it from disk, which in CI once took half
  // of a test's time limit. Pay that here, once, instead of inside whichever tests start first.
  try {
    await (await startInstance()).stop();
  } catch (error) {
    await teardown();
    throw error;
  }
  return teardown;
}
