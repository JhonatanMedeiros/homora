// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n/index';
import { queryClient } from '@/lib/server-state';
import { MeasurementIncidentHistory } from './measurement-incident-history';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});
it('shows a measurement incident and sends acknowledgement to its own endpoint', async () => {
  setLocale('en');
  const fetchMock = vi
    .fn<(url: string, init?: RequestInit) => Promise<unknown>>()
    .mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          items: [
            {
              id: 3,
              source: 'local',
              sourceName: null,
              startedAt: 100,
              endedAt: null,
              failing: 4,
              measured: 5,
              acknowledgement: null,
            },
          ],
          nextBefore: null,
        }),
    })
    .mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ incidentId: 3, actor: 'user:test', acknowledgedAt: 200 }),
    });
  vi.stubGlobal('fetch', fetchMock);
  render(<MeasurementIncidentHistory state="open" />);
  expect(await screen.findByText('4 of 5 checks affected', { exact: false })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Acknowledge incident' }));
  await waitFor(() =>
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/alerts/measurement-incidents/3/acknowledgement',
      expect.objectContaining({ method: 'PUT' }),
    ),
  );
});
