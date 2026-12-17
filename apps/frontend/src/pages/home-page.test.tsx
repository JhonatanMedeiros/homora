// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { useBrowseState } from '@/features/workspace/filters/use-browse-state';
import { HomePage } from './home-page';
import { summaryWidgetTypes } from '@homora/widgets/summary';
import { setLocale } from '@/i18n';
import type { useServices } from '@/features/catalog/use-services';
import type { StatusOverview } from '@homora/shared';

type Data = ReturnType<typeof useServices>;
const service = (id: number, name: string, pinned = false) => ({
  id,
  name,
  url: `http://${name.toLowerCase()}.lan/`,
  category: 'Home',
  description: '',
  position: id,
  pinned,
});
const services = [service(1, 'Jellyfin', true), service(2, 'Radarr'), service(3, 'Sonarr')];
const statuses = {
  1: { status: 'available', latencyMs: 40 },
  2: { status: 'unavailable', reason: 'no-response' },
  3: { status: 'available', latencyMs: 1900 },
};

function dataWith(extra: Partial<Record<keyof Data, unknown>> = {}) {
  return {
    services,
    loaded: true,
    loadError: '',
    groupRows: [{ id: 1, name: 'Home', position: 0 }],
    statuses,
    statusError: false,
    statusAt: null,
    categories: ['Home'],
    pages: [],
    activePageId: 1,
    pageIdOf: () => 0,
    selectPage: () => {},
    sortedIn: () => services,
    blockedIds: new Set<number>(),
    refresh: vi.fn<() => Promise<unknown>>(async () => {}),
    retryStatuses: vi.fn<() => void>(),
    pin: vi.fn<() => Promise<unknown>>(async () => true),
    ...extra,
  } as unknown as Data;
}

const overview: StatusOverview = {
  generatedAt: '2026-01-01T00:00:00.000Z',
  incidents7d: 2,
  incidentsPrevious7d: 1,
  mttrMs: 60_000,
  longestCleanMs: 3_600_000,
  open: {},
  settings: { 3: { failureThreshold: 1, recoveryThreshold: 1, degradedLatencyMs: 800 } },
  sla: { targetPct: 99, actualPct: 99.5 },
};

function stubApi(replies: Record<string, unknown> = {}) {
  const all: Record<string, unknown> = {
    '/api/status-overview': overview,
    '/api/maintenance': { windows: [] },
    '/api/page-widgets': summaryWidgetTypes.map((type, index) => ({
      id: index + 1,
      pageId: 1,
      type,
      name: '',
      config: {},
      connectionId: null,
      position: index,
      version: 1,
      size: 'normal',
    })),
    ...replies,
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => new Response(JSON.stringify(all[url] ?? []))),
  );
}

function Harness({ data, navigate }: { data: Data; navigate: (path: string) => void }) {
  const browse = useBrowseState(0);
  return <HomePage data={data} browse={browse} navigate={navigate} onEditService={() => {}} />;
}
function show(data: Data = dataWith()) {
  const navigate = vi.fn<(path: string) => void>();
  render(
    <MemoryRouter>
      <Harness data={data} navigate={navigate} />
    </MemoryRouter>,
  );
  return { navigate, data };
}

beforeEach(() => {
  setLocale('en');
  localStorage.clear();
  stubApi();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  vi.unstubAllGlobals();
});

it('opens with pinned services, what needs attention and the health numbers', async () => {
  show();
  const pinned = await screen.findByRole('region', { name: 'Pinned' });
  expect(
    within(pinned)
      .getByRole('link', { name: /Jellyfin/ })
      .getAttribute('href'),
  ).toBe('http://jellyfin.lan/');
  const attention = screen.getByRole('region', { name: 'Needs attention' });
  expect(attention.textContent).toContain('Radarr');
  expect(await screen.findByText('Sonarr degraded (1900 ms)')).toBeTruthy();
  expect(
    await screen.findByRole('button', {
      name: 'Sonarr: 1900 ms, slow limit 800 ms',
    }),
  ).toBeTruthy();
  expect(screen.getByRole('region', { name: 'Availability target' }).textContent).toContain(
    '99.5%',
  );
});

it('opens Services filtered by the state chosen in the strip', async () => {
  const { navigate } = show();
  fireEvent.click(await screen.findByRole('button', { name: 'Show Offline: 1' }));
  expect(navigate).toHaveBeenCalledWith('/services?page=1&status=down');
  fireEvent.click(screen.getByRole('button', { name: 'Show All: 3' }));
  expect(navigate).toHaveBeenLastCalledWith('/services?page=1');
});

it('says calmly that nothing needs attention when everything answers', async () => {
  show(
    dataWith({
      statuses: {
        1: { status: 'available', latencyMs: 10, lastAttempt: '2026-01-03T01:00:00Z' },
        2: { status: 'available', latencyMs: 10, lastAttempt: '2026-01-03T02:00:00Z' },
        3: { status: 'available', latencyMs: 10 },
      },
    }),
  );
  expect(await screen.findByText('Nothing needs attention')).toBeTruthy();
  expect(screen.getByText(/Latest check:/).getAttribute('datetime')).toBe(
    '2026-01-03T02:00:00.000Z',
  );
});

it('does not claim all is well when statuses are unknown or stale', async () => {
  const data = dataWith({ statuses: {}, statusError: true });
  show(data);
  expect(await screen.findByText('Nothing is reported offline')).toBeTruthy();
  expect(screen.queryByText('Nothing needs attention')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /try again|retry/i }));
  expect(data.retryStatuses).toHaveBeenCalled();
});

it('explains that Homora cannot measure instead of listing failures', async () => {
  stubApi({
    '/api/status-overview': {
      ...overview,
      measurement: { startedAt: Date.now(), reason: 'network', failing: 3, measured: 3 },
    },
  });
  const { navigate } = show();
  fireEvent.click(await screen.findByRole('button', { name: 'Review connections' }));
  expect(navigate).toHaveBeenCalledWith('/manage/integrations');
});

it('lists the maintenance ahead and links to all of it', async () => {
  stubApi({
    '/api/maintenance': {
      windows: [
        {
          id: 4,
          serviceId: 1,
          startsAt: Date.now() + 3_600_000,
          endsAt: Date.now() + 7_200_000,
          note: 'Disk swap',
        },
      ],
    },
  });
  const { navigate } = show();
  expect(await screen.findByText('Disk swap')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'All maintenance' }));
  expect(navigate).toHaveBeenCalledWith('/maintenance');
});

it('offers the first service when there is none', () => {
  const { navigate } = show(dataWith({ services: [], statuses: {}, sortedIn: () => [] }));
  expect(screen.queryByRole('region', { name: 'Needs attention' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /add/i }));
  expect(navigate).toHaveBeenCalledWith('/manage/services/new');
});

it('shows the load failure with a way to retry', () => {
  const data = dataWith({ loaded: false, loadError: 'Could not load', services: [] });
  show(data);
  expect(screen.getByText('Could not load')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /try again|retry/i }));
  expect(data.refresh).toHaveBeenCalled();
});

it('opens the details in a sheet on narrow screens', async () => {
  show();
  fireEvent.click(
    await screen.findByRole('button', { name: /Details.*Jellyfin|Jellyfin.*details/i }),
  );
  expect(await screen.findByRole('dialog', { name: 'Jellyfin' })).toBeTruthy();
});

it('keeps the full width on wide screens and opens the details in a sheet', async () => {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: query.includes('min-width'),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
  show();
  fireEvent.click(await screen.findByRole('button', { name: /^Jellyfin: Online/ }));
  expect(await screen.findByRole('dialog', { name: 'Jellyfin' })).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Selected service' })).toBeNull();
  expect(screen.queryByRole('navigation', { name: /filter|views/i })).toBeNull();
});
