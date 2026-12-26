import { runAdapterContract } from '../../../test-support/adapter-contract.js';
import { fixture, long, urlCases } from '../../../test-support/integration-test-support.js';
import { createOpnSenseAdapter, type OpnSenseConfig } from './backend.js';

const validConfig: OpnSenseConfig = {
  url: 'https://firewall.example.test',
  tokenId: 'SyntheticKey1234567890AB',
  secret: 'SyntheticSecret1234567890',
};

runAdapterContract({
  name: 'opnsense',
  create: (transport) => createOpnSenseAdapter(transport, (code) => new Error(code)),
  validConfig,
  secrets: [validConfig.tokenId, validConfig.secret],
  invalidConfigs: [
    ...urlCases(['http://firewall.example.test', 'https://firewall.example.test/api']).map(
      ({ label, url }) => ({ label, config: { ...validConfig, url } }),
    ),
    { label: 'empty key', config: { ...validConfig, tokenId: '' } },
    { label: 'key with a colon', config: { ...validConfig, tokenId: 'Synthetic:Key1234567890' } },
    {
      label: 'key with a newline',
      config: { ...validConfig, tokenId: 'SyntheticKey\n1234567890' },
    },
    { label: 'short key', config: { ...validConfig, tokenId: 'short-key' } },
    { label: 'oversized key', config: { ...validConfig, tokenId: long } },
    { label: 'empty secret', config: { ...validConfig, secret: '' } },
    {
      label: 'secret with a newline',
      config: { ...validConfig, secret: 'SyntheticSecret\n12345' },
    },
    { label: 'null config', config: null },
  ],
  fixtures: {
    valid: {
      body: fixture('opnsense/summary.json'),
      expected: {
        version: 'OPNsense 26.7.11-amd64',
        uptimeSeconds: 3723,
        states: { current: 12, limit: 100_000 },
        interfaces: [
          { name: 'WAN', device: 'igc0', rxBytes: 1000, txBytes: 500 },
          { name: 'LAN', device: 'igc1', rxBytes: 0, txBytes: 0 },
        ],
        notRead: [],
      },
    },
    wrongShape: [
      { label: 'empty object', body: {} },
      { label: 'statistics list', body: { statistics: [] } },
    ],
    oversized: [
      {
        label: 'too many interfaces',
        body: {
          statistics: Object.fromEntries(
            Array.from({ length: 200 }, (_, index) => [
              `[n${index}] (igc${index}) / 192.0.2.1`,
              { name: `igc${index}`, 'received-bytes': 1, 'sent-bytes': 1 },
            ]),
          ),
        },
      },
    ],
    echoSecret: (secret) => ({
      versions: [secret],
      name: secret,
      statistics: {
        [secret]: { name: secret, address: secret, 'received-bytes': 1, 'sent-bytes': 1 },
      },
    }),
  },
});
