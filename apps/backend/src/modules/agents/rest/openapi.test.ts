import { readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { restOpenApiDocument } from './openapi.js';

const file = new URL('../../../../openapi/v1.json', import.meta.url);

// The committed document lets reviewers see API changes; it is generated from the contracts.
// Refresh it with `bun run openapi:write`.
const write = process.env.HOMORA_WRITE_OPENAPI === '1';

it.runIf(write)('writes the OpenAPI document', () => {
  writeFileSync(file, `${JSON.stringify(restOpenApiDocument(), null, 2)}\n`);
  expect(readFileSync(file, 'utf8')).toContain('"openapi"');
});

it('the committed OpenAPI document matches the route contracts', () => {
  const generated = restOpenApiDocument();
  expect(JSON.parse(readFileSync(file, 'utf8')), 'Run `bun run openapi:write`.').toEqual(generated);
});
