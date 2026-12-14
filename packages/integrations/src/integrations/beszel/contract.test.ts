import { runAdapterContract } from '../../../test-support/adapter-contract.js';
import { fixture, urlCases } from '../../../test-support/integration-test-support.js';
import { createBeszelAdapter } from './backend.js';

const secret = 'beszel-test-password';
const identity = 'reader@example.test';
const NOW = Date.parse('2026-06-01T12:00:00.000Z');
const validConfig = { url: 'https://beszel.example.test', identity, secret };

const page = (items: unknown, total?: number, perPage = 200) => {
  const count = total ?? (Array.isArray(items) ? items.length : undefined);
  return {
    page: 1,
    perPage,
    totalItems: count,
    totalPages: count === 0 ? 0 : Math.ceil((count ?? Number.NaN) / perPage),
    items,
  };
};

const system = (over: Record<string, unknown>) => ({
  id: 'aaaaaaaaaaaaaaa',
  name: 'system-a',
  status: 'up',
  updated: '2026-06-01 11:58:00.000Z',
  info: { cpu: 1, mp: 2, dp: 3 },
  ...over,
});

runAdapterContract({
  name: 'beszel',
  create: (transport) =>
    createBeszelAdapter(
      transport,
      (code) => new Error(code),
      () => NOW,
    ),
  validConfig,
  secrets: [secret],
  invalidConfigs: [
    ...urlCases(['http://beszel.example.test', 'https://beszel.example.test/hub']).map(
      ({ label, url }) => ({ label, config: { url, identity, secret } }),
    ),
    { label: 'empty password', config: { ...validConfig, secret: '' } },
    { label: 'oversized password', config: { ...validConfig, secret: 'a'.repeat(257) } },
    { label: 'control character in password', config: { ...validConfig, secret: 'x\ny' } },
    { label: 'empty email', config: { ...validConfig, identity: '' } },
    { label: 'email without a domain', config: { ...validConfig, identity: 'reader' } },
    { label: 'email with a space', config: { ...validConfig, identity: 'reader @example.test' } },
    { label: 'null config', config: null },
  ],
  fixtures: {
    valid: {
      body: fixture('beszel/systems.json'),
      expected: {
        counts: { up: 1, down: 1, paused: 1, pending: 1, stale: 1, unknown: 0 },
        total: 5,
        attention: 3,
        worst: [
          {
            id: 'bbbbbbbbbbbbbbb',
            name: 'system-b',
            state: 'down',
            cpu: null,
            memory: null,
            disk: null,
            updated: '2026-06-01T11:00:00.000Z',
          },
          {
            id: 'sys3357a29d23fe77',
            name: 'system-e',
            state: 'stale',
            cpu: 80,
            memory: 90,
            disk: 70,
            updated: '2026-06-01T11:00:00.000Z',
          },
          {
            id: 'sys00000000001',
            name: 'system-d',
            state: 'pending',
            cpu: 0,
            memory: 25,
            disk: 10,
            updated: '2026-06-01T11:59:00.000Z',
          },
        ],
      },
    },
    wrongShape: [
      { label: 'missing list', body: {} },
      { label: 'items is not an array', body: page({}) },
      { label: 'id with unsupported characters', body: page([system({ id: 'ABC' })]) },
      { label: 'oversized id', body: page([system({ id: 'a'.repeat(65) })]) },
      {
        label: 'total does not match the page',
        body: page([system({})], 2),
      },
    ],
    oversized: [
      { label: 'too many systems', body: page([system({})], 501) },
      { label: 'long name', body: page([system({ name: 'n'.repeat(129) })]) },
      { label: 'percentage above 100', body: page([system({ info: { cpu: 101, mp: 1, dp: 1 } })]) },
      {
        label: 'more items than the page size',
        body: {
          ...page([system({})], 2, 1),
          items: [system({}), system({ id: 'bbbbbbbbbbbbbbb' })],
        },
      },
    ],
    echoSecret: (value) => page([system({ name: value })]),
  },
});
