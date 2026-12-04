// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { useBrowseState, type BrowseState } from './use-browse-state';

afterEach(cleanup);

function mount(entry: string) {
  const seen: { browse?: BrowseState; search?: string } = {};
  function Probe() {
    seen.browse = useBrowseState(1);
    seen.search = useLocation().search;
    return null;
  }
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Probe />
    </MemoryRouter>,
  );
  return seen;
}

it('reads the filters from the URL, so a link opens the same view', () => {
  const seen = mount('/services?status=down&favorites=1&node=3:pve-a');
  expect(seen.browse?.statusFilter).toBe('down');
  expect(seen.browse?.favoritesOnly).toBe(true);
  expect(seen.browse?.nodeFilter).toEqual({ connectionId: 3, node: 'pve-a' });
});

it('ignores values that name no filter', () => {
  const seen = mount('/services?status=broken&favorites=yes&node=pve');
  expect(seen.browse?.statusFilter).toBe('all');
  expect(seen.browse?.favoritesOnly).toBe(false);
  expect(seen.browse?.nodeFilter).toBeNull();
});

it('applies every filter changed in one click, and drops the ones cleared', () => {
  const seen = mount('/services?page=2&status=down&favorites=1');
  act(() => {
    seen.browse?.setStatusFilter('all');
    seen.browse?.setFavoritesOnly((value) => !value);
    seen.browse?.setNodeFilter({ connectionId: 5, node: 'pve-b' });
  });
  expect(new URLSearchParams(seen.search).toString()).toBe('page=2&node=5%3Apve-b');
  expect(seen.browse?.statusFilter).toBe('all');
  expect(seen.browse?.favoritesOnly).toBe(false);
  expect(seen.browse?.nodeFilter).toEqual({ connectionId: 5, node: 'pve-b' });
});
