import type { Service } from '@homora/shared';
import { expect, it } from 'vitest';
import { serializeConfiguration } from './index.js';

const card = (icon: string): Service => ({
  id: 1,
  name: 'Media',
  url: 'https://media.example.test',
  category: 'Home',
  description: '',
  icon,
});
const uploaded = `upload-sha256:${'a'.repeat(64)}`;
const groups = [{ name: 'Home' }];
const versionOf = (services: Service[], settings = {}) =>
  (JSON.parse(serializeConfiguration(groups, services, 'json', settings)) as { version: number })
    .version;

it('uses the oldest format that carries what the file holds', () => {
  expect(versionOf([card('server')])).toBe(9);
  // Only a file whose cards show uploaded icons asks for the newest one.
  expect(versionOf([card(uploaded)])).toBe(12);
  // The inventory has its own format, the newest one: older releases refuse its stoppage periods.
  const inventory = { inventory: { version: 1 } as never };
  expect(versionOf([card('server')], inventory)).toBe(13);
  expect(versionOf([card(uploaded)], inventory)).toBe(13);
});
