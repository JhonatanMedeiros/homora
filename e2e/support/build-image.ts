// Builds the image the end-to-end tests run against, under this checkout's tag (see image.ts).
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { e2eImage } from './image.ts';

const image = e2eImage();
console.log(`Building ${image}`);
const { status } = spawnSync('docker', ['build', '--target', 'homora', '-t', image, '.'], {
  cwd: resolve(import.meta.dirname, '../..'),
  stdio: 'inherit',
});
process.exit(status ?? 1);
