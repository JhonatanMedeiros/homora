// @vitest-environment happy-dom
import type { Service } from '@homora/shared';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { setLocale } from '@/i18n/index';
import { queryClient } from '@/lib/server-state';
import { CommandPalette } from './command-palette';
import type { Props } from './use-command-palette';

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
});
beforeEach(() => setLocale('en'));
afterEach(() => {
  cleanup();
  queryClient.clear();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const wiki = {
  id: 1,
  name: 'Wiki',
  alias: 'notes',
  category: 'Home',
  url: 'http://wiki.lan/',
  description: '',
  links: [{ id: 9, url: 'http://10.0.0.5/admin', name: 'Admin', openTarget: null, type: null }],
} as unknown as Service;

function setup(extra: Partial<Props> = {}) {
  const props: Props = {
    open: true,
    onOpenChange: vi.fn<(open: boolean) => void>(),
    services: [wiki],
    statuses: { 1: { status: 'available', lastAttempt: null, latencyMs: 12.4 } },
    blockedIds: new Set<number>(),
    onShowMap: vi.fn<() => void>(),
    onAddService: vi.fn<() => void>(),
    onToggleTheme: vi.fn<() => void>(),
    onNavigate: vi.fn<Props['onNavigate']>(),
    onGoToCard: vi.fn<(service: Service) => void>(),
    onPin: vi.fn<Props['onPin']>().mockResolvedValue(true),
    onOpenHelp: vi.fn<() => void>(),
    onLogout: vi.fn<() => void>(),
    pages: [],
    onSelectPage: vi.fn<(id: number) => void>(),
    view: 'list',
    onViewChange: vi.fn<Props['onViewChange']>(),
    showDescriptions: true,
    onShowDescriptionsChange: vi.fn<(show: boolean) => void>(),
    ...extra,
  };
  render(<CommandPalette {...props} />);
  return props;
}

const input = () => screen.getByRole('combobox');
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const press = (key: string, more: Record<string, boolean> = {}) =>
  fireEvent.keyDown(input(), { key, ...more });

const stubClipboard = () => {
  const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue();
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  return writeText;
};

/** Every list the palette reads answers empty, except the ones given. */
const stubApi = (answers: Record<string, unknown> = {}) => {
  const fetchSpy = vi.fn<typeof fetch>((request) => {
    const { pathname } = new URL(String(request), 'http://homora.test');
    return Promise.resolve(Response.json(answers[pathname] ?? []));
  });
  vi.stubGlobal('fetch', fetchSpy);
  return fetchSpy;
};

it('finds a service by its short link and shows its latency', () => {
  stubApi();
  setup();
  type('notes');
  expect(screen.getByText('Wiki')).toBeTruthy();
  expect(screen.getByText('12 ms')).toBeTruthy();
});

it('copies the extra address, not the service one, with Alt+Enter on its row', async () => {
  stubApi();
  const writeText = stubClipboard();
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  setup();
  type('10.0.0.5');
  press('Enter', { altKey: true });
  await waitFor(() => expect(writeText).toHaveBeenCalledWith('http://10.0.0.5/admin'));
  expect(open).not.toHaveBeenCalled();
});

it('lists settings and account subsections only once something is typed', () => {
  stubApi();
  const props = setup();
  expect(screen.queryByText('Account: Profile and security')).toBeNull();
  type('password');
  fireEvent.click(screen.getByText('Account: Profile and security'));
  expect(props.onNavigate).toHaveBeenCalledWith('/account');
});

it('steps into the actions of a service with the arrow and comes back with Escape', async () => {
  stubApi();
  const props = setup();
  type('wiki');
  press('ArrowRight');
  expect(screen.getByText('Open in a new tab')).toBeTruthy();
  expect((input() as HTMLInputElement).value).toBe('');
  press('Escape');
  await waitFor(() => expect((input() as HTMLInputElement).value).toBe('wiki'));
  expect(props.onOpenChange).not.toHaveBeenCalled();
});

it('opens the edit form and hands the service to the maintenance screen', () => {
  stubApi();
  const props = setup();
  fireEvent.click(screen.getByRole('button', { name: 'Actions for Wiki' }));
  fireEvent.click(screen.getByText('Edit service'));
  expect(props.onNavigate).toHaveBeenCalledWith('/manage/services/1/edit');
  cleanup();
  const again = setup();
  fireEvent.click(screen.getByRole('button', { name: 'Actions for Wiki' }));
  fireEvent.click(screen.getByText('Schedule maintenance'));
  expect(again.onNavigate).toHaveBeenCalledWith('/maintenance', false, { serviceId: 1 });
});

it('pins from the actions and offers acknowledgement only for an open outage', async () => {
  stubApi({ '/api/acknowledgements': {} });
  const props = setup();
  fireEvent.click(screen.getByRole('button', { name: 'Actions for Wiki' }));
  expect(screen.queryByText('Acknowledge the outage')).toBeNull();
  fireEvent.click(screen.getByText('Pin to Home'));
  await waitFor(() => expect(props.onPin).toHaveBeenCalledWith(1, true));
});

it('chooses a view from its own list', () => {
  stubApi();
  const props = setup();
  expect(screen.queryByText('View: table')).toBeNull();
  fireEvent.click(screen.getByText('Change view…'));
  fireEvent.click(screen.getByText('View: table'));
  expect(props.onViewChange).toHaveBeenCalledWith('table');
});

it('remembers a command and lists it among the recents', () => {
  stubApi();
  setup();
  fireEvent.click(screen.getByText('Add service'));
  cleanup();
  setup();
  expect(screen.getAllByText('Add service')).toHaveLength(2);
});

it('keeps only commands after >', () => {
  stubApi();
  setup();
  type('>');
  expect(screen.queryByText('Wiki')).toBeNull();
  expect(screen.getByText('Add service')).toBeTruthy();
});

it('searches the inventory once typing settles and opens the result', async () => {
  const fetchSpy = stubApi({
    '/api/inventory/assets': {
      items: [
        {
          uid: 'abc',
          kind: 'equipment',
          name: 'Rack switch',
          manufacturer: 'Acme',
          model: 'S24',
          serial: '',
          assetTag: '',
          category: { uid: 'c', key: null, name: 'Network' },
          lifecycle: 'active',
          archived: false,
          location: null,
          installedIn: null,
          rack: null,
          warrantyUntil: null,
          warranty: 'unknown',
          nextReview: null,
          review: 'none',
          linkCount: 0,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 25,
    },
  });
  const props = setup();
  expect(fetchSpy).not.toHaveBeenCalled();
  type('@switch');
  fireEvent.click(await screen.findByText('Rack switch'));
  expect(props.onNavigate).toHaveBeenCalledWith('/inventory/assets/abc');
  expect(fetchSpy.mock.calls.map(([url]) => String(url)).join()).not.toContain('probes');
});

it('does not match commands by scattered letters', () => {
  stubApi();
  setup();
  type('ade');
  expect(screen.queryByText('Add service')).toBeNull();
});

it('asks for more text after @ instead of saying nothing exists', () => {
  stubApi();
  setup();
  type('@');
  expect(screen.getByText('Type at least two characters to search the inventory.')).toBeTruthy();
});

const probe = {
  id: 7,
  name: 'Gateway',
  address: 'http://10.0.0.1',
  checkType: 'ping',
  checkInterval: null,
  expectedStatus: null,
  checkMatch: null,
  allowPrivate: false,
  isPublic: false,
  connectivityReference: false,
  agent: null,
};

it('links a result to its own record, not just to the list', async () => {
  stubApi({ '/api/probes': [probe] });
  const props = setup();
  type('gateway');
  fireEvent.click(await screen.findByText('Gateway'));
  expect(props.onNavigate).toHaveBeenCalledWith('/manage/probes?item=7');
});

it('says part of the search failed instead of saying nothing exists', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(() => Promise.resolve(new Response('{}', { status: 400 }))),
  );
  setup();
  type('gateway');
  expect(await screen.findByText('Some results could not be loaded.')).toBeTruthy();
  expect(screen.queryByText('Nothing found.')).toBeNull();
});
