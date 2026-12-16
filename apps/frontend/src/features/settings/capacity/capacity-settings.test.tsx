// @vitest-environment happy-dom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n/index';
import { CapacitySettings } from './capacity-settings';

function mockFetch(requests: { url: string; method: string; body?: string }[]) {
  return (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    requests.push({ url, method, body: typeof init?.body === 'string' ? init.body : undefined });
    if (url === '/api/capacity/series' && method === 'POST')
      return Promise.resolve(
        new Response(JSON.stringify({ id: 'b9ef4ae8-d100-4ed8-9632-3da68ca8cc17' }), {
          status: 201,
        }),
      );
    if (url === '/api/capacity/series')
      return Promise.resolve(new Response(JSON.stringify({ series: [] })));
    if (url === '/api/discovery/sources')
      return Promise.resolve(
        new Response(
          JSON.stringify({
            sources: [
              {
                id: 'a'.repeat(32),
                name: 'Agent A',
                revoked: 0,
                createdAt: 1,
                receivedAt: null,
                stale: false,
              },
            ],
          }),
        ),
      );
    if (url === '/api/connections') return Promise.resolve(new Response('[]'));
    return Promise.resolve(new Response('{}', { status: 404 }));
  };
}

const isCreateRequest = (request: { url: string; method: string }) =>
  request.url === '/api/capacity/series' && request.method === 'POST';

it('adds an explicitly selected agent metric without exposing a mount path', async () => {
  setLocale('en');
  const requests: { url: string; method: string; body?: string }[] = [];
  vi.stubGlobal('fetch', vi.fn(mockFetch(requests)));
  render(<CapacitySettings />);
  await screen.findByText('No capacity sources selected.');
  fireEvent.click(screen.getByRole('combobox', { name: 'Source' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Agent A' }));
  fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Server memory' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add metric' }));
  await waitFor(() => expect(requests.some((request) => isCreateRequest(request))).toBe(true));
  await waitFor(() =>
    expect((screen.getByLabelText('Display name') as HTMLInputElement).value).toBe(''),
  );
  const posted = requests.find((request) => isCreateRequest(request))!;
  expect(JSON.parse(posted.body!)).toMatchObject({
    sourceKind: 'agent',
    sourceId: 'a'.repeat(32),
    resourceKey: 'host',
    resourceName: 'Server memory',
    metric: 'memory',
    intervalMs: 60_000,
  });
});
