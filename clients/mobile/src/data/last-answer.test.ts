import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseDeviceStatus } from '@homora/device-contract';
import { parseAnswer, serializeAnswer } from './last-answer.ts';

const url = 'https://homora.example.com';
const status = parseDeviceStatus(
  JSON.parse(
    readFileSync(
      new URL('../../../../packages/device-contract/fixtures/status.json', import.meta.url),
      'utf8',
    ),
  ),
);
assert.ok(status);

test('reads back the last answer of the same server', () => {
  assert.deepEqual(parseAnswer(serializeAnswer(url, status), url), status);
});

test('ignores another server and unreadable files', () => {
  assert.equal(parseAnswer(serializeAnswer(url, status), 'https://other.example.com'), null);
  for (const text of [null, '', '{', 'null', '{"url":"https://homora.example.com"}'])
    assert.equal(parseAnswer(text, url), null, String(text));
});
