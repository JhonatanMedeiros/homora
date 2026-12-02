import { docker, IMAGE, LABEL } from './docker.js';

const lines = (output: string) => output.split('\n').filter(Boolean);

/** Removes what an interrupted run left behind, and fails early when the image is missing. */
export default async function globalSetup() {
  if (!(await docker('image', 'ls', '--quiet', IMAGE))) {
    throw new Error(`Image ${IMAGE} not found. Build it with "pnpm test:e2e:build".`);
  }
  const filter = ['--filter', `label=${LABEL}`];
  const containers = lines(await docker('ps', '-aq', ...filter));
  if (containers.length > 0) await docker('rm', '-f', '-v', ...containers);
  const volumes = lines(await docker('volume', 'ls', '-q', ...filter));
  if (volumes.length > 0) await docker('volume', 'rm', ...volumes);
  const networks = lines(await docker('network', 'ls', '-q', ...filter));
  if (networks.length > 0) await docker('network', 'rm', ...networks);
}
