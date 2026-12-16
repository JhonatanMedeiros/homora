// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AlertsBell } from './alerts-bell';
import { setLocale } from '@/i18n/index';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('shows capacity alerts without describing a removed service or an outage', async () => {
  setLocale('en');
  const item = {
    id: 1,
    serviceId: null,
    incidentId: null,
    serviceName: 'Storage',
    kind: 'capacity-critical',
    confirmedAt: 1700000000000,
    startedAt: 1700000000000,
    endedAt: null,
    reason: 'disk',
    httpStatus: null,
    readAt: null,
  };
  vi.stubGlobal(
    'fetch',
    vi.fn<() => Promise<Response>>(() =>
      Promise.resolve(new Response(JSON.stringify({ unread: 1, nextBefore: null, items: [item] }))),
    ),
  );
  render(<AlertsBell onService={vi.fn<() => void>()} />);
  fireEvent.click(await screen.findByRole('button', { name: /1 unread/u }));
  expect(await screen.findByText('Capacity critical')).toBeTruthy();
  expect(screen.getByText('Disk')).toBeTruthy();
  expect(screen.queryByText('Service removed')).toBeNull();
  expect(screen.queryByText('Down')).toBeNull();
});
