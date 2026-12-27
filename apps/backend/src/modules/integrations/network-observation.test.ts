import { expect, it } from 'vitest';
import { readNetworkObservation, type NetworkSource } from './network-observation.js';

const source: NetworkSource = {
  connectionId: 7,
  generation: 2,
  intervalSeconds: { clients: 60, signal: 15, clientTraffic: 60, speedTest: 3600 },
};
const sample = {
  connectionId: 7,
  generation: 2,
  observedAt: 100_000,
  coverage: 'complete',
  measurement: { metric: 'clients', unit: 'count', value: 0 },
};

it('keeps a measured zero and expires it after two collection intervals', () => {
  expect(readNetworkObservation(source, sample, 220_000)).toEqual({
    status: 'fresh',
    reading: sample,
  });
  expect(readNetworkObservation(source, sample, 220_001)).toEqual({
    status: 'stale',
    observedAt: 100_000,
  });
});

it('rejects missing, replaced and future sources without retaining the payload', () => {
  expect(readNetworkObservation(null, sample, 100_000)).toEqual({ status: 'unknown' });
  for (const change of [{ connectionId: 8 }, { generation: 1 }, { observedAt: 100_001 }])
    expect(readNetworkObservation(source, { ...sample, ...change }, 100_000)).toEqual({
      status: 'unknown',
    });
});

it('rejects invalid measurements and unexpected fields without echoing input', () => {
  for (const change of [
    { credential: 'unexpected' },
    { measurement: null },
    ...[{ clientId: 1 }, { unit: 'bytes' }, { value: -1 }, { value: Infinity }, { value: 0.5 }].map(
      (fields) => ({ measurement: { ...sample.measurement, ...fields } }),
    ),
  ])
    expect(readNetworkObservation(source, { ...sample, ...change }, 100_000)).toEqual({
      status: 'unknown',
    });
});

it('does not infer WAN capability from a speed test in the same units', () => {
  const measurement = { metric: 'speedTest', direction: 'download', unit: 'bit/s', value: 42000 };
  const test = { ...sample, measurement, coverage: 'partial' };
  expect(readNetworkObservation(source, test, 300_000)).toEqual({ status: 'fresh', reading: test });
  const wan = { ...sample, measurement: { ...measurement, metric: 'wan', windowMs: 60_000 } };
  expect(readNetworkObservation(source, wan, 100_000)).toEqual({ status: 'unsupported' });
});

it('requires current per-connection consent even when reading cached client metrics', () => {
  for (const measurement of [
    { metric: 'signal', clientId: 3, unit: 'dBm', value: -61 },
    {
      metric: 'clientTraffic',
      clientId: 3,
      unit: 'bytes',
      value: 0,
      direction: 'upload',
      windowMs: 5000,
    },
  ]) {
    const input = { ...sample, measurement };
    expect(readNetworkObservation(source, input, 100_000)).toEqual({ status: 'disabled' });
    expect(
      readNetworkObservation({ ...source, individualCollection: true }, input, 100_000),
    ).toEqual({
      status: 'fresh',
      reading: input,
    });
    expect(
      readNetworkObservation({ ...source, individualCollection: false }, input, 100_000),
    ).toEqual({ status: 'disabled' });
  }
});
