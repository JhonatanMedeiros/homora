import { expect, it } from 'vitest';
import { runAdapterContract } from '../../../test-support/adapter-contract.js';
import { fixture, urlCases, long } from '../../../test-support/integration-test-support.js';
import { speedtestTrackerManifest } from './definition.js';
import { createManifestAdapter } from '../../../test-support/integration-test-support.js';

const speedtestToken = '1|speedtest-SECRET321';
/** An answer shaped as the service writes it, with what a case changes. */
const newest = (more: Record<string, unknown>) => ({
  data: [{ download_bits_human: 'a', upload_bits_human: 'b', ping: 1, ...more }],
});
runAdapterContract({
  name: 'speedtest-tracker',
  create: (transport) => createManifestAdapter(speedtestTrackerManifest, transport),
  validConfig: { url: 'https://speedtest.example.test', secret: speedtestToken },
  secrets: [speedtestToken],
  invalidConfigs: [
    ...urlCases(['http://speedtest.example.test']).map(({ label, url }) => ({
      label,
      config: { url, secret: speedtestToken },
    })),
    { label: 'empty token', config: { url: 'https://speedtest.example.test', secret: '' } },
    {
      label: 'token with whitespace',
      config: { url: 'https://speedtest.example.test', secret: 'a b' },
    },
    { label: 'oversized token', config: { url: 'https://speedtest.example.test', secret: long } },
  ],
  fixtures: {
    valid: {
      body: fixture('speedtest-tracker/results-newest-completed.json'),
      expected: {
        download: '104.00 Mbps',
        upload: '20.80 Mbps',
        ping: 11.25,
        testedAt: '2026-12-24 10:52:58',
      },
    },
    wrongShape: [
      { label: 'no fields', body: {} },
      { label: 'numeric human text', body: newest({ download_bits_human: 1 }) },
      {
        label: 'not a list',
        body: { download_bits_human: 'a', upload_bits_human: 'b', ping: 1 },
      },
      { label: 'string ping', body: newest({ ping: '1' }) },
    ],
    oversized: [
      { label: 'long download text', body: newest({ download_bits_human: long }) },
      { label: 'huge ping', body: newest({ ping: 1e9 }) },
    ],
    echoSecret: (secret) => newest({ download_bits_human: secret }),
  },
});

it('keeps the measurement when the test time cannot be read', async () => {
  const answer = fixture('speedtest-tracker/results-newest-completed.json') as { data: object[] };
  const body = { ...answer, data: [{ ...answer.data[0], created_at: 1_767_261_600 }] };
  const adapter = createManifestAdapter(speedtestTrackerManifest, async () => ({
    status: 200,
    body,
  }));
  const data = await adapter.collect({
    url: 'https://speedtest.example.test',
    secret: speedtestToken,
  });
  expect(data).toMatchObject({ download: '104.00 Mbps', testedAt: null });
});
