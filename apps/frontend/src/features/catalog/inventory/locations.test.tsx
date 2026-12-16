// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { LocationsView } from './locations-view';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const place = (uid: string, path: string[], parentUid: string | null) => ({
  uid,
  name: path.at(-1),
  parentUid,
  note: '',
  path,
  assetCount: path.length,
  rackCount: 0,
  version: 1,
});

it('shows places as a tree and the chosen one with its actions, without any agent', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            locations: [
              place('a'.repeat(32), ['Home'], null),
              place('b'.repeat(32), ['Home', 'Office'], 'a'.repeat(32)),
            ],
          }),
          { headers: { 'content-type': 'application/json' } },
        ),
      ),
    ),
  );
  render(
    <MemoryRouter>
      <LocationsView />
    </MemoryRouter>,
  );
  const office = await screen.findByRole('treeitem', { name: /office/iu });
  expect(office.getAttribute('aria-level')).toBe('2');
  expect(screen.getByRole('group', { name: /home/iu })).toBeTruthy();
  fireEvent.click(office);
  const detail = screen.getByRole('group', { name: /office/iu });
  expect(detail.textContent).toContain('Home → Office');
  expect(detail.querySelector('a')?.getAttribute('href')).toContain(`location=${'b'.repeat(32)}`);
});
