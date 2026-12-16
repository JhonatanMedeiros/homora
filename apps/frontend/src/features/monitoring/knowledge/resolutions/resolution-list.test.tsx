// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Resolution } from '@homora/contracts';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { ResolutionList } from './resolution-list';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

const item = (id: number, name: string, solution: string): Resolution => ({
  id,
  incidentId: id * 10,
  monitor: { uid: `m-${name}`, id, name },
  origin: 'automatic',
  startedAt: 1_700_000_000_000,
  endedAt: 1_700_000_300_000,
  reason: 'no-response',
  httpStatus: null,
  cause: 'configuration',
  diagnosis: '',
  solution,
  prevention: '',
  author: { kind: 'user', name: 'Ana' },
  createdAt: 1_700_000_400_000,
  updatedAt: 1_700_000_400_000,
  version: 1,
});

it('groups solutions by service when grouped mode is active and supports quick inline edit', async () => {
  setLocale('en');
  const fetchMock = vi
    .fn<(url: string, init?: RequestInit) => Promise<unknown>>()
    .mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({ ...item(1, 'Jellyfin', 'Cleared transcode cache'), version: 2 }),
    });
  vi.stubGlobal('fetch', fetchMock);

  const { container } = render(
    <MemoryRouter>
      <ResolutionList
        grouped
        resolutions={[
          item(1, 'Jellyfin', 'Restarted container'),
          item(2, 'Jellyfin', 'Updated reverse proxy'),
          item(3, 'Pi-hole', 'Flushed DNS cache'),
        ]}
      />
    </MemoryRouter>,
  );

  expect(container.querySelector('[data-homora="memory-grouped"]')).toBeTruthy();
  const quickEditButtons = screen.getAllByRole('button', {
    name: /Quick edit solution for Jellyfin/,
  });
  fireEvent.click(quickEditButtons[0]!);

  const textarea = screen.getByRole('textbox', { name: 'Solution' });
  fireEvent.change(textarea, { target: { value: 'Cleared transcode cache' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save solution' }));

  await screen.findByText('Restarted container');
  expect(fetchMock).toHaveBeenCalled();
  expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/knowledge/resolutions/1');
});
