/** The widget through the registration: which test it asks for and when it says that test ran. */
import { describe, expect, it, vi } from 'vitest';
import { fixture } from '../../../test-support/integration-test-support.js';
import type { IntegrationTransport } from '../../backend.js';
import { createSpeedtestTrackerRegistration } from './registration.js';

const token = '1|speedtest-SECRET321';
const answer = fixture('speedtest-tracker/results-newest-completed.json') as {
  data: Record<string, unknown>[];
};

function setup(body: unknown, status = 200) {
  const transport = vi.fn<IntegrationTransport>(async () => ({ status, body }));
  const read = createSpeedtestTrackerRegistration((code) => new Error(code)).prepare!({
    publicConfig: { url: 'https://home.example.test/speed/' },
    credentials: { secret: token },
    transport,
  });
  return { read, transport };
}
const withData = (data: Record<string, unknown>) => ({
  ...answer,
  data: [{ ...answer.data[0], data }],
});

describe('speed test summary', () => {
  // The newest of all tests may have failed or still be running, and then carries no speeds.
  it('asks for the newest completed test, so that a newer failure does not blank it', async () => {
    const { read, transport } = setup(answer);
    await expect(read()).resolves.toMatchObject({ download: '104.00 Mbps', ping: 11.25 });
    const [request] = transport.mock.calls[0]!;
    const url = new URL(request.path, request.origin);
    expect(url.pathname).toBe('/speed/api/v1/results');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      'filter[status]': 'completed',
      sort: '-created_at',
      'page[size]': '1',
    });
    expect(request.authorization).toBe(`Bearer ${token}`);
    // Without it the service redirects a wrong token to its sign-in page.
    expect(request.accept).toBe('application/json');
  });

  // `created_at` is in the APP_TIMEZONE of the service; only the test's own timestamp says which.
  it('dates the test by its own zoned timestamp', async () => {
    // Recorded in São Paulo: `created_at` says 10:52:58, three hours behind the real instant.
    await expect(setup(answer).read()).resolves.toMatchObject({
      testedAt: '2026-12-24T13:52:58Z',
    });
  });

  it.each([
    ['no payload timestamp', {}],
    ['one without a zone', { timestamp: '2026-01-01 13:00:00' }],
    ['one that is not text', { timestamp: 1_767_261_600 }],
  ])('keeps the creation time with %s', async (_label, data) => {
    await expect(setup(withData(data)).read()).resolves.toMatchObject({
      testedAt: '2026-12-24 10:52:58',
    });
  });

  // As 1.15.3 answered for a completed test with `download` 0: no `*_bits_human` at all.
  it('keeps a measured zero, whose text the service leaves out', async () => {
    const { download_bits_human: _, ...row } = answer.data[0]!;
    const { read } = setup({ ...answer, data: [{ ...row, download: 0 }] });
    await expect(read()).resolves.toMatchObject({
      download: '0.00 bps',
      upload: '20.80 Mbps',
    });
  });

  it('does not make up a speed that was not measured', async () => {
    const { download_bits_human: _, ...row } = answer.data[0]!;
    const { read } = setup({ ...answer, data: [{ ...row, download: null }] });
    await expect(read()).rejects.toThrow('Invalid response from Speedtest Tracker.');
  });

  it('says there is no result when no test has completed', async () => {
    const { read } = setup({ data: [], meta: { total: 0 } });
    await expect(read()).rejects.toThrow('No completed speedtest result is available yet.');
  });

  it.each([401, 403])('keeps a refusal (%i) apart from having no result', async (status) => {
    await expect(setup({ message: 'no' }, status).read()).rejects.toThrow(
      'Speedtest Tracker refused authentication or access.',
    );
  });
});
