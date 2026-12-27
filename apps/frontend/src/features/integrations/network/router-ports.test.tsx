// @vitest-environment happy-dom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { RouterPortsCards } from './router-ports';

const stored = {
  url: 'https://router.example.test',
  allowPrivate: true,
  hasSecret: true,
  hasCa: true,
};
const connection = { id: 1, type: 'openwrt', name: 'Synthetic router', ...stored };
const catalog = [
  { type: 'openwrt', label: 'OpenWrt', capabilities: ['network-summary', 'router-ports'] },
];

function serve(data: unknown, connections: unknown[] = [connection]) {
  vi.stubGlobal(
    'fetch',
    vi.fn<(input: RequestInfo | URL) => Promise<Response>>(async (input) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url.endsWith('/data'))
        return data === 'error'
          ? Response.json({ error: 'internal-error' }, { status: 500 })
          : Response.json({ data, checkedAt: '2026-01-01T10:00:00.000Z' });
      return Response.json(url.includes('catalog') ? catalog : connections);
    }),
  );
}

beforeEach(() => {
  setLocale('en');
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('says each state in words, with a speed only where there is link', async () => {
  serve({
    routerPorts: {
      status: 'ok',
      ports: [
        { name: 'lan1', role: 'lan', state: 'link', speedMbps: 2500 },
        { name: 'lan2', role: null, state: 'no-link', speedMbps: null },
        { name: 'lan3', role: null, state: 'disabled', speedMbps: null },
        { name: 'sfp', role: null, state: 'unread', speedMbps: null },
        { name: 'wan', role: 'wan', state: 'link', speedMbps: null },
      ],
    },
  });
  render(<RouterPortsCards />);
  const items = await screen.findAllByRole('listitem');
  expect(items.map((item) => item.textContent)).toEqual([
    'lan1LANLink up2.5\u00A0Gbps',
    'lan2No link',
    'lan3Port disabled; cable unknown',
    'sfpNo reading',
    'wanWANLink upSpeed not reported',
  ]);
  expect(screen.getByText(/does not show where they are on the box/)).toBeTruthy();
  // Shape as well as color: no two states draw the same socket.
  const drawn = items.map((item) => item.querySelector('svg')!.innerHTML);
  expect(new Set(drawn.slice(0, 4)).size).toBe(4);
});

it.each([
  ['denied', 'add "getBoardJSON" to the "luci-rpc" list'],
  ['swconfig', 'This router uses a swconfig switch'],
  ['absent', 'rpcd-mod-luci is installed'],
  ['none', 'declares no ports'],
  ['failed', 'could not be read this time'],
])('explains %s without drawing a list', async (status, text) => {
  serve({ routerPorts: { status } });
  render(<RouterPortsCards />);
  expect(await screen.findByText(text, { exact: false })).toBeTruthy();
  expect(screen.queryByRole('list')).toBeNull();
});

it('says that a connection did not answer, and that an answer is not understood', async () => {
  serve('error');
  render(<RouterPortsCards />);
  expect(await screen.findByText('This connection did not answer.')).toBeTruthy();
  cleanup();
  queryClient.clear();
  serve({ version: '1' });
  render(<RouterPortsCards />);
  expect(await screen.findByText('This connection answered in an unexpected format.')).toBeTruthy();
});

it('draws nothing without a connection that reports ports', async () => {
  serve({}, [{ ...connection, type: 'omada' }]);
  const { container } = render(<RouterPortsCards />);
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(container.textContent).toBe('');
});
