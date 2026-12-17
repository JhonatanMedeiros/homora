// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MaintenanceFollowed } from './maintenance-followed';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const body = {
  hypothesis: true,
  evaluatedAt: new Date().toISOString(),
  truncated: false,
  items: [
    {
      id: 2,
      name: 'App',
      depth: 1,
      baseline: { status: 'available', observedAt: '2026-12-01T10:00:00.000Z' },
      first: { status: 'unavailable', observedAt: '2026-12-01T12:00:00.000Z' },
      state: 'failing',
      dueBy: null,
    },
    {
      id: 3,
      name: 'Worker',
      depth: 2,
      baseline: null,
      first: null,
      state: 'no-reading',
      dueBy: null,
    },
  ],
};

it('separates a service still failing from one without a reading, as a hypothesis', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body))));
  render(<MaintenanceFollowed serviceId={1} windowId={4} />);
  fireEvent.click(screen.getByRole('button', { name: /acompanhar dependentes|follow dependent/i }));
  const rows = await screen.findAllByRole('listitem');
  expect(rows).toHaveLength(2);
  expect(rows[0]!.textContent).toMatch(/App/);
  expect(rows[0]!.textContent).toMatch(/ainda com falha|still failing/i);
  expect(rows[1]!.textContent).toMatch(/sem leitura|no reading/i);
  expect(screen.getByText(/hipótese|hypothesis/i)).toBeTruthy();
});

it('says so when nothing is recorded and when the request fails', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(JSON.stringify({ ...body, items: [] }))),
  );
  render(<MaintenanceFollowed serviceId={1} windowId={4} />);
  fireEvent.click(screen.getByRole('button', { name: /acompanhar dependentes|follow dependent/i }));
  expect(await screen.findByText(/nenhum serviço dependente|no dependent services/i)).toBeTruthy();
  cleanup();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 500 })));
  render(<MaintenanceFollowed serviceId={1} windowId={4} />);
  fireEvent.click(screen.getByRole('button', { name: /acompanhar dependentes|follow dependent/i }));
  expect(await screen.findByRole('alert')).toBeTruthy();
});
