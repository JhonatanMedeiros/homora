// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { WidgetHostProvider, type WidgetHost } from '../../../ui/host.js';
import { en } from '../messages.en.js';
import type { SummaryResult } from '../source.js';
import { widgetUI } from './index.js';

type ReadSource = NonNullable<WidgetHost['readSource']>;

afterEach(cleanup);

function translate(key: string, params?: Record<string, string | number>) {
  let text: string = en[key as keyof typeof en] ?? key;
  if (params)
    for (const [name, value] of Object.entries(params))
      text = text.replaceAll(`{${name}}`, String(value));
  return text;
}

function show(readSource?: WidgetHost['readSource'], connectionId?: number, limit = 5) {
  const View = widgetUI.View;
  return render(
    <WidgetHostProvider value={{ locale: 'en-US', connectionId, readSource, t: translate }}>
      <View config={{ limit }} />
    </WidgetHostProvider>,
  );
}

const reading: SummaryResult = {
  counts: { up: 3, down: 1, paused: 2, pending: 0, stale: 1, unknown: 0 },
  total: 7,
  attention: 2,
  worst: [
    {
      id: 'bbbbbbbbbbbbbbb',
      name: 'system-b',
      state: 'down',
      cpu: 91,
      memory: null,
      disk: 10,
      updated: '2026-06-01T11:00:00.000Z',
    },
    {
      id: 'eeeeeeeeeeeeeee',
      name: 'system-e',
      state: 'stale',
      cpu: 80,
      memory: 90,
      disk: 70,
      updated: '2026-06-01T11:00:00.000Z',
    },
  ],
  fetchedAt: Date.parse('2026-06-01T12:00:00.000Z'),
  stale: true,
};

it('shows counts, keeps paused separate, and lists only the worst systems', async () => {
  const readSource = vi.fn<ReadSource>(async <T,>() => reading as T) as ReadSource;
  show(readSource, 3, 1);
  expect(await screen.findByText('system-b')).toBeTruthy();
  expect(screen.queryByText('system-e')).toBeNull();
  expect(screen.getAllByText('Down')).toHaveLength(2);
  expect(screen.getAllByText('Paused')).toHaveLength(1);
  expect(screen.getByText('2')).toBeTruthy();
  expect(screen.getByText('Showing the last successful reading.')).toBeTruthy();
  expect(screen.getByText('Showing 1 of 2 systems that need attention')).toBeTruthy();
  expect(screen.getByText('CPU 91%')).toBeTruthy();
  expect(screen.getByText('Memory —')).toBeTruthy();
  expect(readSource).toHaveBeenCalledWith(
    'beszel-summary',
    { connectionId: 3 },
    expect.any(AbortSignal),
  );
});

it('distinguishes an empty hub, a quiet hub, errors and a missing connection', async () => {
  const empty = vi.fn<ReadSource>(
    async <T,>() =>
      ({
        counts: { up: 0, down: 0, paused: 0, pending: 0, stale: 0, unknown: 0 },
        total: 0,
        attention: 0,
        worst: [],
        fetchedAt: 1_000,
        stale: false,
      }) as T,
  ) as ReadSource;
  show(empty, 3);
  expect(await screen.findByText('No systems reported.')).toBeTruthy();
  cleanup();
  const quiet = vi.fn<ReadSource>(
    async <T,>() =>
      ({
        counts: { up: 4, down: 0, paused: 1, pending: 0, stale: 0, unknown: 0 },
        total: 5,
        attention: 0,
        worst: [],
        fetchedAt: 1_000,
        stale: false,
      }) as T,
  ) as ReadSource;
  show(quiet, 3);
  expect(await screen.findByText('No systems need attention.')).toBeTruthy();
  expect(screen.getByText('Paused')).toBeTruthy();
  cleanup();
  const failed = vi.fn<ReadSource>(async () => {
    throw new Error('secret');
  }) as ReadSource;
  show(failed, 3);
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.queryByText('secret')).toBeNull();
  cleanup();
  show();
  expect(screen.getByText('Choose a Beszel connection.')).toBeTruthy();
});

it('labels the list limit so it can be changed from the keyboard', () => {
  const Editor = widgetUI.Editor;
  render(
    <WidgetHostProvider value={{ locale: 'en-US', t: translate }}>
      <Editor config={{ limit: 5 }} onChange={() => {}} />
    </WidgetHostProvider>,
  );
  expect(screen.getByLabelText('Systems to list')).toBeTruthy();
  expect(widgetUI.canSubmit?.({ limit: 5 })).toBe(true);
  expect(widgetUI.canSubmit?.({ limit: 50 })).toBe(false);
});
