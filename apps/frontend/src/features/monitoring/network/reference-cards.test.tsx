// @vitest-environment happy-dom
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ConnectivityReference } from '@homora/widgets';
import type { UptimeSummary } from '@homora/shared';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { ReferenceCards } from './reference-cards';

const at = Date.parse('2026-01-01T10:00:00.000Z');

const reference = (more: Partial<ConnectivityReference> = {}): ConnectivityReference => ({
  id: 1,
  name: 'Synthetic resolver',
  kind: 'public',
  state: 'ok',
  stale: false,
  lastAttempt: at,
  latencyMs: 9,
  uptimePct: 50,
  measuredChecks: 10,
  unknownChecks: 2,
  ...more,
});

/** Three half hours: answered, not answered and not checked. */
const summary: UptimeSummary = {
  range: '24h',
  uptimePct: 50,
  checks: 12,
  downChecks: 5,
  unknownChecks: 2,
  lastLatencyMs: 9,
  reconfigured: false,
  buckets: (['up', 'down', 'unknown'] as const).map((status, index) => ({
    start: new Date(at - (3 - index) * 1_800_000).toISOString(),
    status,
    checks: status === 'unknown' ? 0 : 5,
    avgLatencyMs: status === 'up' ? 9 : null,
  })),
};

function serve(items: ConnectivityReference[] | 'error', history: UptimeSummary | 'error') {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      const { pathname } = new URL(input, 'http://localhost');
      if (pathname === '/api/widget-sources/monitoring/connectivity' && items !== 'error')
        return Response.json({ generatedAt: at, items, total: items.length });
      if (/^\/api\/services\/\d+\/uptime$/u.test(pathname) && history !== 'error')
        return Response.json(history);
      return Response.json({ error: 'internal-error' }, { status: 500 });
    }),
  );
}

const show = () =>
  render(
    <MemoryRouter>
      <ReferenceCards />
    </MemoryRouter>,
  );
const card = async (name: string) =>
  within((await screen.findByRole('heading', { name })).closest('li')!);
const states = (group: HTMLElement) =>
  [...group.children].map((bar) => (bar as HTMLElement).dataset.state);

beforeEach(() => {
  setLocale('en');
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('draws the real checks of each reference, a stretch without one not as an answer', async () => {
  serve([reference()], summary);
  show();
  const item = await card('Synthetic resolver');
  expect(states(await item.findByRole('group'))).toEqual(['up', 'down', 'unknown']);
  expect(item.getByText('9 ms')).toBeTruthy();
  expect(item.getByText(/^External reference · Answering · Checked /)).toBeTruthy();
  expect(
    item.getByText('50% answering in 24 h, 10 measured checks · 2 unknown, left out'),
  ).toBeTruthy();
  expect(screen.getByRole('list', { name: /Check bars/ }).textContent).toContain(
    'No check with a result',
  );
});

it('lists external references first and gives an old answer no response time', async () => {
  serve(
    [reference({ id: 2, name: 'Synthetic gateway', kind: 'private' }), reference({ stale: true })],
    summary,
  );
  show();
  const item = await card('Synthetic resolver');
  expect(item.getByText(/Answering · Old reading/)).toBeTruthy();
  expect(item.queryByText('9 ms')).toBeNull();
  expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
    'Synthetic resolver',
    'Synthetic gateway',
  ]);
});

it('keeps the card and says so when its history cannot be read', async () => {
  serve([reference()], 'error');
  show();
  const item = await card('Synthetic resolver');
  expect(await item.findByText('The check history could not be read.')).toBeTruthy();
  expect(item.queryByRole('group')).toBeNull();
});

it('says how to add a reference when there is none', async () => {
  serve([], summary);
  show();
  expect(await screen.findByText('No connectivity reference yet')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Open probes' })).toBeTruthy();
});

it('offers to try again when the references cannot be read', async () => {
  serve('error', summary);
  show();
  expect(await screen.findByText('Connectivity references could not be read.')).toBeTruthy();
  expect(screen.getByRole('button', { name: /again/i })).toBeTruthy();
});
