// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { AlertRoutingRule, NotificationChannel } from '@homora/contracts';
import { RuleEditor } from './rule-editor';
import { setLocale } from '@/i18n/index';
import { queryClient } from '@/lib/server-state';

const channel: NotificationChannel = {
  id: 2,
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
const original: AlertRoutingRule = {
  id: 1,
  priority: 10,
  enabled: true,
  selector: {},
  action: { kind: 'deliver', channelIds: [2] },
  schedule: { timeZone: 'UTC', windows: [{ day: 1, startMinute: 1380, endMinute: 1440 }] },
  followUps: [
    { kind: 'reminder', delayMs: 60_001, channelIds: [2], repeats: 1, repeatEveryMs: 120_000 },
  ],
};
const monitors = [{ id: 1, name: 'Synthetic probe' }];

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('submits the old snapshot with edited values and preserves the draft on conflict', async () => {
  setLocale('en');
  const fetchMock = vi
    .fn<(url: string, init?: RequestInit) => Promise<unknown>>()
    .mockResolvedValue({
      ok: false,
      status: 409,
      json: () => Promise.resolve({ code: 'alert-rule-conflict' }),
    });
  vi.stubGlobal('fetch', fetchMock);
  const onClose = vi.fn<() => void>();
  render(
    <RuleEditor
      rule={original}
      nextPriority={20}
      monitors={monitors}
      groups={[]}
      channels={[channel]}
      onClose={onClose}
    />,
  );
  fireEvent.change(screen.getByLabelText('Priority'), { target: { value: '11' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save rule' }));
  expect(await screen.findByText(/This rule changed elsewhere/u)).toBeTruthy();
  expect((screen.getByLabelText('Priority') as HTMLInputElement).value).toBe('11');
  const sent = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
  expect(sent.expected).toEqual(original);
  expect(sent.value).toEqual({ ...original, id: undefined, priority: 11 });
  expect(onClose).not.toHaveBeenCalled();
});

it('asks for confirmation before saving a discard action', async () => {
  setLocale('en');
  const fetchMock = vi
    .fn<(url: string, init?: RequestInit) => Promise<unknown>>()
    .mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          id: 1,
          priority: 10,
          enabled: true,
          selector: {},
          action: { kind: 'discard' },
        }),
    });
  vi.stubGlobal('fetch', fetchMock);
  const onClose = vi.fn<() => void>();
  render(
    <RuleEditor
      rule={{ id: 1, priority: 10, enabled: true, selector: {}, action: { kind: 'discard' } }}
      nextPriority={20}
      monitors={[]}
      groups={[]}
      channels={[]}
      onClose={onClose}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save rule' }));
  const dialog = await screen.findByRole('alertdialog');
  expect(fetchMock).not.toHaveBeenCalled();
  expect(within(dialog).getByText(/not be sent to external channels/u)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save rule' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(fetchMock.mock.calls[0][1]?.method).toBe('PUT');
});

it('creates a scoped rule with a weekly window and a reminder', async () => {
  setLocale('en');
  const fetchMock = vi
    .fn<(url: string, init?: RequestInit) => Promise<unknown>>()
    .mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          id: 1,
          priority: 20,
          enabled: true,
          selector: { monitorIds: [1] },
          action: { kind: 'deliver', channelIds: [2] },
          schedule: { timeZone: 'UTC', windows: [{ day: 1, startMinute: 1380, endMinute: 1440 }] },
          followUps: [{ kind: 'reminder', delayMs: 3_600_000, channelIds: [2], repeats: 0 }],
        }),
    });
  vi.stubGlobal('fetch', fetchMock);
  const onClose = vi.fn<() => void>();
  render(
    <RuleEditor
      rule={null}
      nextPriority={20}
      monitors={monitors}
      groups={[]}
      channels={[channel]}
      onClose={onClose}
    />,
  );
  fireEvent.click(screen.getByRole('checkbox', { name: 'Synthetic probe' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Synthetic channel' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Limit notification hours' }));
  fireEvent.change(screen.getByLabelText('IANA time zone'), { target: { value: 'UTC' } });
  fireEvent.change(screen.getByLabelText('Start (HH:MM)'), { target: { value: '23:00' } });
  fireEvent.change(screen.getByLabelText('End (HH:MM)'), { target: { value: '24:00' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add step' }));
  const step = screen.getByRole('group', { name: 'Step 1' });
  fireEvent.click(within(step).getByRole('checkbox', { name: 'Synthetic channel' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save rule' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(fetchMock.mock.calls[0][0]).toBe('/api/alerts/rules');
  expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
    priority: 20,
    enabled: true,
    selector: { monitorIds: [1] },
    action: { kind: 'deliver', channelIds: [2] },
    schedule: { timeZone: 'UTC', windows: [{ day: 1, startMinute: 1380, endMinute: 1440 }] },
    followUps: [{ kind: 'reminder', delayMs: 3_600_000, channelIds: [2], repeats: 0 }],
  });
});
