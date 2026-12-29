import type { IntegrationManifest } from '../../integration-manifest.js';
import { urlField } from '../fields.js';

const printable = '[\\x21-\\x7e]+';

export const speedtestTrackerManifest: IntegrationManifest = {
  kind: 'manifest',
  type: 'speedtest-tracker',
  label: 'Speedtest Tracker',
  mark: 'ST',
  brandIcon: 'ookla-speedtest',
  capabilities: ['speedtest-results'],
  fields: [
    urlField({ httpsOnly: true, allowPath: true, errorCode: 'https-url-required' }),
    {
      key: 'secret',
      kind: 'secret',
      label: 'API token',
      required: true,
      maxLength: 4096,
      pattern: printable,
      help: 'Create it at /admin/api-tokens with only the "Read Results" ability.',
      errorCode: 'invalid-token',
    },
  ],
  auth: { type: 'bearer' },
  // The newest test that finished: the newest of all may have failed or still be running. The list
  // is asked, not `/results/latest`, which ignores the status filter before 1.15.
  requests: [
    {
      id: 'newest',
      path: '/api/v1/results',
      query: { 'filter[status]': 'completed', sort: '-created_at', 'page[size]': '1' },
    },
  ],
  extract: [
    {
      op: 'pick',
      out: 'download',
      path: ['data', 0, 'download_bits_human'],
      type: 'string',
      maxLength: 40,
    },
    {
      op: 'pick',
      out: 'upload',
      path: ['data', 0, 'upload_bits_human'],
      type: 'string',
      maxLength: 40,
    },
    { op: 'pick', out: 'ping', path: ['data', 0, 'ping'], type: 'number', min: 0, max: 100000 },
    // When the test ran, which is not when Homora asked. Older answers may not say.
    {
      op: 'pick',
      out: 'testedAt',
      path: ['data', 0, 'created_at'],
      type: 'string',
      maxLength: 40,
      optional: true,
      discardInvalid: true,
    },
  ],
  display: {
    summary: { text: 'Download: {download} · Upload: {upload} · Ping: {ping} ms' },
    stats: [
      { label: 'Download', labelKey: 'stat.download', field: 'download', value: '{download}' },
      { label: 'Upload', labelKey: 'stat.upload', field: 'upload', value: '{upload}' },
      { label: 'Ping', labelKey: 'stat.ping', field: 'ping', value: '{ping} ms' },
    ],
  },
  messages: { notFound: 'No completed speedtest result is available yet.' },
};
