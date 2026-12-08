import { expect, it } from 'vitest';
import { parseCapacityFile } from './capacity-file.js';
import { readConfiguration } from './main.js';

it('allows capacity-only operation without a Docker socket and validates intervals', () => {
  const text = JSON.stringify({ version: 1, mounts: [{ key: 'data', path: '/mnt/data' }] });
  const read = () => Buffer.from(text);
  const base = {
    HOMORA_AGENT_ORIGIN: 'https://homora.test',
    HOMORA_AGENT_TOKEN_FILE: '/token',
    HOMORA_AGENT_DOCKER: 'false',
    HOMORA_AGENT_CAPACITY_FILE: '/capacity.json',
  };
  expect(readConfiguration(base, read)).toMatchObject({
    docker: false,
    mounts: [{ key: 'data', path: '/mnt/data' }],
  });
  expect(() => readConfiguration({ ...base, HOMORA_AGENT_INTERVAL: '65' }, read)).toThrow(
    'Capacity requires an interval',
  );
});
it('rejects malformed or ambiguous configuration without exposing paths', () => {
  expect(() => parseCapacityFile('{')).toThrow('not valid JSON');
  expect(() =>
    parseCapacityFile(
      JSON.stringify({ version: 1, mounts: [{ key: 'data', path: 'secret-relative-path' }] }),
    ),
  ).toThrow('Invalid capacity mounts');
  expect(() => parseCapacityFile(JSON.stringify({ version: 1, mounts: [], extra: true }))).toThrow(
    'Invalid capacity file',
  );
});
