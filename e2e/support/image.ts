import { createHash } from 'node:crypto';
import { basename, resolve } from 'node:path';

const checkout = resolve(import.meta.dirname, '../..');

/**
 * One tag per checkout, so a worktree that rebuilds its image does not replace the one another
 * worktree is testing. The hash tells apart checkouts whose folders share a name. CI and anyone
 * testing a published image set `HOMORA_E2E_IMAGE`.
 */
export function e2eImage(env = process.env, path = checkout): string {
  if (env.HOMORA_E2E_IMAGE) return env.HOMORA_E2E_IMAGE;
  const folder = basename(path)
    .toLowerCase()
    .replaceAll(/[^a-z0-9_.-]+/g, '-')
    .slice(0, 60)
    .replaceAll(/^[.-]+|[.-]+$/g, '');
  const hash = createHash('sha256').update(path).digest('hex').slice(0, 8);
  return `homora-e2e:${folder ? `${folder}-` : ''}${hash}`;
}
