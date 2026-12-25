// @vitest-environment happy-dom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { ControllerAlerts } from './controller-alerts';

function serve(data: unknown) {
  const fetch = vi.fn<() => Promise<Response>>(async () =>
    data === 'error'
      ? Response.json({ error: 'internal-error' }, { status: 500 })
      : Response.json({ data, checkedAt: '2026-01-01T10:00:00.000Z' }),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}
const value = () => screen.getByText('Unresolved alerts').nextElementSibling!.textContent;

beforeEach(() => {
  setLocale('en');
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('shows the count of the window, a measured zero included', async () => {
  serve({ alerts: { unresolved: 0, windowHours: 24 } });
  render(<ControllerAlerts connectionId={1} />);
  expect(await screen.findByText('in the last 24 h')).toBeTruthy();
  expect(value()).toBe('0');
});

it('shows a dash when the controller did not give them', async () => {
  serve({ alerts: null });
  render(<ControllerAlerts connectionId={1} />);
  expect(await screen.findByText('The controller did not give them.')).toBeTruthy();
  expect(value()).toBe('—');
});

it.each([
  ['whose answer has no alerts', { version: '1' }],
  ['that does not answer', 'error'],
])('draws no figure for a connection %s', async (_case, data) => {
  const fetch = serve(data);
  const { container } = render(<ControllerAlerts connectionId={1} />);
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(fetch).toHaveBeenCalled();
  expect(container.textContent).toBe('');
});
