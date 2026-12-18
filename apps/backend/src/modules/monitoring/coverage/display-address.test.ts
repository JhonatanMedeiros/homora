import { expect, it } from 'vitest';
import { displayAddress } from './explanation.js';

it('shows an address without credentials, query or fragment, whatever its scheme', () => {
  expect(displayAddress('ssh://INERT-USER:INERT-PASS@host.example.test:22/path?k=INERT#f')).toBe(
    'ssh://host.example.test:22/path',
  );
  expect(displayAddress('postgres://INERT-USER:INERT-PASS@db.example.test/app')).toBe(
    'postgres://db.example.test/app',
  );
  expect(displayAddress('https://INERT-USER:INERT-PASS@wiki.example.test/a?t=INERT')).toBe(
    'https://wiki.example.test/a',
  );
  expect(displayAddress('INERT-USER:INERT-PASS@host.example.test:22')).toBe('host.example.test:22');
  expect(displayAddress(null)).toBeNull();
});
