import { expect, it, vi } from 'vitest';
import { reportError } from './error-reporting';

it('sends the type and the stack lines to the own server, once, without the message', () => {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json({ ok: true }));
  vi.stubGlobal('fetch', fetch);
  const error = new TypeError('cannot reach nas.home.lan\n    at 10.0.0.5:8006:1');
  error.stack = `TypeError: ${error.message}\n    at open (https://x.test/assets/index.js:1:2)`;
  reportError(error);
  reportError(error);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({
    type: 'TypeError',
    frames: ['    at open (https://x.test/assets/index.js:1:2)'],
  });
  vi.unstubAllGlobals();
});
