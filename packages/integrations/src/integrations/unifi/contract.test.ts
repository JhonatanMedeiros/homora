import { runAdapterContract } from '../../../test-support/adapter-contract.js';
import type { FakeTransport } from '../../../test-support/adapter-contract.js';
import { fixture, long, urlCases } from '../../../test-support/integration-test-support.js';
import { createUnifiAdapter } from './backend.js';

const secret = 'unifi-key-SYNTHETIC';
const siteId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const validConfig = { url: 'https://unifi.example.test', siteId, secret };

const routes = {
  info: fixture('unifi/info.json'),
  sites: fixture('unifi/sites.json'),
  devices: fixture('unifi/devices.json'),
  clients: fixture('unifi/clients.json'),
};
const routeOf = (path: string) =>
  path.includes('/clients')
    ? 'clients'
    : path.includes('/devices')
      ? 'devices'
      : path.includes('/sites')
        ? 'sites'
        : 'info';

const create = (transport: FakeTransport) =>
  createUnifiAdapter(
    async (request) => {
      const response = await transport(request);
      const body = response.body as { routeTable?: Record<string, unknown> } | null;
      return response.status === 200 && body?.routeTable
        ? { status: 200, body: body.routeTable[routeOf(request.path)] }
        : response;
    },
    (code) => new Error(code),
  );

const ok = { ...validConfig };

runAdapterContract({
  name: 'unifi',
  create,
  validConfig,
  secrets: [secret],
  pathFields: ['siteId'],
  invalidConfigs: [
    ...urlCases(['http://unifi.example.test', 'https://unifi.example.test/proxy']).map(
      ({ label, url }) => ({ label, config: { ...ok, url } }),
    ),
    { label: 'site id is not a UUID', config: { ...ok, siteId: 'default' } },
    { label: 'empty API key', config: { ...ok, secret: '' } },
    { label: 'API key with a space', config: { ...ok, secret: 'a b' } },
    { label: 'API key with a newline', config: { ...ok, secret: 'a\nb' } },
    { label: 'oversized API key', config: { ...ok, secret: long } },
    { label: 'null config', config: null },
  ],
  fixtures: {
    valid: {
      body: { routeTable: routes },
      expected: {
        applicationVersion: '11.1.65',
        clients: { total: 4 },
        devices: {
          total: 3,
          online: 2,
          offline: 1,
          pending: 0,
          interrupted: 0,
          isolated: 0,
          unknown: 0,
          accessPoint: { total: 2, online: 2 },
          switching: { total: 1, online: 0 },
          gateway: { total: 1, online: 1 },
        },
        unavailable: {},
      },
    },
    wrongShape: [
      { label: 'empty object', body: {} },
      { label: 'version is a number', body: { applicationVersion: 11 } },
      { label: 'page without a total', body: { offset: 0, limit: 200, count: 0, data: [] } },
    ],
    oversized: [{ label: 'huge version', body: { applicationVersion: 'x'.repeat(5000) } }],
    echoSecret: (value) => ({
      applicationVersion: value,
      offset: 0,
      limit: 200,
      count: 1,
      totalCount: 1,
      data: [{ id: value, name: value }],
    }),
  },
});
