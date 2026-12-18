// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { queryClient } from '@/lib/server-state';
import { ShareCopyCard } from './share-copy-card';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

const review = {
  fields: ['address', 'description'],
  changed: { credentials: 0, query: 2, fragment: 0, host: 1 },
  removed: {
    descriptions: 3,
    widgets: 0,
    connectionNames: 1,
    customCss: false,
    monitoring: 0,
    runbooks: false,
    inventory: false,
  },
  functionLost: [{ name: 'Wiki', field: 'address', linkName: null, changes: ['query', 'host'] }],
  functionLostTruncated: false,
  notDetected: true,
};

function stub() {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockImplementation(() => Promise.resolve(new Response(JSON.stringify(review))));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
const reviewButton = () => screen.getByRole('button', { name: /revisar|review/i });

it('reviews first, lists the links that lose function and does not promise to find every secret', async () => {
  const fetchMock = stub();
  render(<ShareCopyCard />);
  expect(screen.queryByRole('link', { name: /baixar|download/i })).toBeNull();
  fireEvent.click(screen.getByRole('checkbox', { name: /host.*(privad|private)/i }));
  fireEvent.click(reviewButton());
  expect(await screen.findByText(/Wiki/)).toBeTruthy();
  expect(String(fetchMock.mock.calls[0]![0])).toContain('hideHosts=true');
  expect(screen.getByText(/não detecta|does not detect/i)).toBeTruthy();
  const link = screen.getByRole('link', { name: /json/i });
  expect(link.getAttribute('href')).toContain('/api/config/export?share=true');
  expect(link.getAttribute('href')).toContain('hideHosts=true');
});

it('asks for a new review when the choices change', async () => {
  stub();
  render(<ShareCopyCard />);
  fireEvent.click(reviewButton());
  await screen.findByText(/Wiki/);
  fireEvent.click(screen.getByRole('checkbox', { name: /descri/i }));
  expect(screen.queryByRole('link', { name: /json/i })).toBeNull();
});

function deferred() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

it('locks the choices while reviewing, and downloads exactly what was reviewed', async () => {
  const pending = deferred();
  const fetchMock = vi.fn<typeof fetch>().mockImplementation(() => pending.promise);
  vi.stubGlobal('fetch', fetchMock);
  render(<ShareCopyCard />);
  fireEvent.click(screen.getByRole('checkbox', { name: /host.*(privad|private)/i }));
  fireEvent.click(reviewButton());
  const text = screen.getByRole('checkbox', { name: /descri/i });
  expect(text.hasAttribute('disabled') || text.dataset.disabled !== undefined).toBe(true);
  fireEvent.click(text);
  pending.resolve(new Response(JSON.stringify(review)));
  const link = await screen.findByRole('link', { name: /json/i });
  expect(link.getAttribute('href')).toContain('hideHosts=true');
  expect(link.getAttribute('href')).not.toContain('removeText');
});
