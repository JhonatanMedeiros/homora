// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { AlertRoutingRule, NotificationChannel } from '@homora/contracts';
import { RuleSimulation } from './rule-simulation';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('shows the saved rule and enabled channels returned by a simulation', async () => {
  setLocale('en');
  const channel: NotificationChannel = {
    id: 3,
    name: 'Synthetic channel',
    type: 'webhook',
    locale: 'en',
    enabled: true,
    allowPrivate: false,
    includeUrl: false,
    lastSentAt: null,
    lastError: null,
    failures: 0,
  };
  const fetchMock = vi
    .fn<(url: string, init?: RequestInit) => Promise<unknown>>()
    .mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ ruleId: 7, channelIds: [3], discarded: false }),
    });
  vi.stubGlobal('fetch', fetchMock);
  render(<RuleSimulation monitors={[]} groups={[]} channels={[channel]} />);
  fireEvent.click(screen.getByRole('button', { name: 'Simulate routing' }));
  expect(await screen.findByText('Matched: Rule 7')).toBeTruthy();
  expect(screen.getByText('Enabled channels: Synthetic channel')).toBeTruthy();
  expect(fetchMock.mock.calls[0][0]).toBe('/api/alerts/rules/simulate');
  expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
    monitorId: null,
    groupId: null,
    eventType: 'down',
    severity: 'critical',
  });
});

it('renders a priority-ordered decision table marking disabled, skipped, matched and not reached rules', async () => {
  setLocale('en');
  const channel: NotificationChannel = {
    id: 3,
    name: 'Pager',
    type: 'webhook',
    locale: 'en',
    enabled: true,
    allowPrivate: false,
    includeUrl: false,
    lastSentAt: null,
    lastError: null,
    failures: 0,
  };
  const rules: AlertRoutingRule[] = [
    {
      id: 1,
      priority: 10,
      enabled: false,
      selector: {},
      action: { kind: 'deliver', channelIds: [3] },
    },
    {
      id: 2,
      priority: 20,
      enabled: true,
      selector: { severities: ['info'] },
      action: { kind: 'deliver', channelIds: [3] },
    },
    {
      id: 7,
      priority: 30,
      enabled: true,
      selector: { eventTypes: ['down'], severities: ['critical'] },
      action: { kind: 'deliver', channelIds: [3] },
    },
    {
      id: 9,
      priority: 40,
      enabled: true,
      selector: {},
      action: { kind: 'discard' },
    },
  ];
  vi.stubGlobal(
    'fetch',
    vi.fn<(url: string, init?: RequestInit) => Promise<unknown>>().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ ruleId: 7, channelIds: [3], discarded: false }),
    }),
  );
  render(<RuleSimulation rules={rules} monitors={[]} groups={[]} channels={[channel]} />);
  fireEvent.click(screen.getByRole('button', { name: 'Simulate routing' }));
  const table = await screen.findByRole('table', { name: 'Rule evaluation order' });
  const rows = Array.from(table.querySelectorAll<HTMLTableRowElement>('tbody tr'));
  expect(rows.map((row) => row.dataset.evalStatus)).toEqual([
    'disabled',
    'skipped',
    'matched',
    'not-reached',
    'not-reached',
  ]);
  expect(rows[1]?.textContent).toContain('Different severity');
});
