import { readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { webOpenApiDocument } from './web-openapi.js';

const file = new URL('../../../openapi/web.json', import.meta.url);

// The committed document lets reviewers see API changes; it is generated from the contracts.
// Refresh it with `bun run openapi:write`.
const write = process.env.HOMORA_WRITE_OPENAPI === '1';

it.runIf(write)('writes the web API document', () => {
  writeFileSync(file, `${JSON.stringify(webOpenApiDocument(), null, 2)}\n`);
  expect(readFileSync(file, 'utf8')).toContain('"openapi"');
});

it('the committed web API document matches the route contracts', () => {
  expect(JSON.parse(readFileSync(file, 'utf8')), 'Run `bun run openapi:write`.').toEqual(
    webOpenApiDocument(),
  );
});

it('documents every web route and none of the versioned API', () => {
  const paths = Object.keys(webOpenApiDocument().paths);
  expect(paths).toContain('/api/widget-sources/monitoring/problems');
  expect(paths.filter((path) => path.startsWith('/api/v1/'))).toEqual([]);
});
