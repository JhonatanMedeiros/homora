import { docker, IMAGE, LABEL, NETWORK } from './docker.js';

const lines = (output: string) => output.split('\n').filter(Boolean);

async function cleanup() {
  const filter = ['--filter', `label=${LABEL}`];
  const containers = lines(await docker('ps', '-aq', ...filter));
  if (containers.length > 0) await docker('rm', '-f', '-v', ...containers);
  const volumes = lines(await docker('volume', 'ls', '-q', ...filter));
  if (volumes.length > 0) await docker('volume', 'rm', ...volumes);
  const networks = lines(await docker('network', 'ls', '-q', ...filter));
  if (networks.length > 0) await docker('network', 'rm', ...networks);
}

/**
 * Removes what an interrupted run left behind, fails early when the image is missing, and creates
 * the single Docker network shared by the run's isolated containers.
 */
export default async function globalSetup() {
  if (!(await docker('image', 'ls', '--quiet', IMAGE))) {
    throw new Error(`Image ${IMAGE} not found. Build it with "pnpm test:e2e:build".`);
  }
  await cleanup();
  await docker('network', 'create', '--label', LABEL, NETWORK);
  return cleanup;
}
