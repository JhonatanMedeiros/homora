import { readFileSync } from 'node:fs';
import { dockerPush } from '@homora/contracts';
import { describe, expect, it } from 'vitest';

// docker/start.mjs is plain JavaScript that runs before any workspace build, so it cannot import
// the contract. This test is what keeps both nginx configurations aligned with it.
const repoRoot = new URL('../../../../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, repoRoot), 'utf8');

/** The regex of the `location ~` block that proxies `/api/`, `/mcp` and the machine pushes. */
function apiProxyPattern(config: string): RegExp {
  const match = /location ~ (\^\/\(api\/\|[^\s{]+)\s*\{/u.exec(config);
  if (!match?.[1]) throw new Error('API proxy location not found');
  return new RegExp(match[1], 'u');
}

describe('nginx proxies every Docker agent push route in the contract', () => {
  const paths = Object.values(dockerPush).map((route) => route.path);
  const sources = {
    'docker/default.conf.template': () => read('docker/default.conf.template'),
    'docker/start.mjs': () => read('docker/start.mjs'),
  };

  it('knows at least the capacity route', () => {
    expect(paths).toContain('/docker-push/capacity');
  });

  for (const [name, load] of Object.entries(sources)) {
    it(`${name} forwards ${paths.length} contract routes and nothing broader`, () => {
      const pattern = apiProxyPattern(load());
      for (const path of paths) expect(pattern.test(path), path).toBe(true);
      expect(pattern.test('/docker-push/unknown')).toBe(false);
      expect(pattern.test('/docker-push/capacity/extra')).toBe(false);
    });
  }
});
