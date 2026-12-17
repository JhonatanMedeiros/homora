// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { queryClient } from '@/lib/server-state';
import { ServiceStateExplanation } from './service-state-explanation';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

const base = {
  id: 3,
  kind: 'service',
  evaluatedAt: '2026-12-01T12:00:00.000Z',
  cause: 'agent-late',
  openAddress: 'https://app.test/open',
  target: 'http://10.0.0.5:9000/health',
  source: { kind: 'agent', name: 'Rack agent' },
  observedAt: '2026-12-01T11:50:00.000Z',
  ageSeconds: 600,
  intervalSeconds: 60,
  reading: { status: 'available', reason: 'responding' },
};
const answer = (body: object, status = 200) =>
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));

it('says why there is no measurement, with opening address and real target apart', async () => {
  answer(base);
  render(<ServiceStateExplanation serviceId={3} />);
  expect(await screen.findByText(/agente.*atrasad|agent.*late|behind/i)).toBeTruthy();
  expect(screen.getByText('https://app.test/open')).toBeTruthy();
  expect(screen.getByText('http://10.0.0.5:9000/health')).toBeTruthy();
  expect(screen.getByText(/Rack agent/)).toBeTruthy();
});

it('words a local service without any integration', async () => {
  answer({
    ...base,
    cause: 'ok',
    source: { kind: 'homora' },
    openAddress: null,
    kind: 'probe',
  });
  render(<ServiceStateExplanation serviceId={3} />);
  expect(
    await screen.findByText(/medição está em dia|reading is current|up to date/i),
  ).toBeTruthy();
});

it('shows an error instead of a guess when the explanation cannot be read', async () => {
  answer({}, 500);
  render(<ServiceStateExplanation serviceId={3} />);
  expect(await screen.findByRole('alert')).toBeTruthy();
});
