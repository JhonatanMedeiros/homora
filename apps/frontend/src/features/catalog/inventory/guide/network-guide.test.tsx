// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { DeviceSource, NetworkGuide as Guide } from '@homora/contracts';
import { NETWORK_GUIDE_STEPS, type NetworkGuideStepId, type Probe } from '@homora/shared';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { GuideButton, NetworkGuide, useNetworkGuide } from './index';

const PATH = '/api/inventory/network-guide';
let guide: Guide;
let sources: DeviceSource[];
let probes: Probe[];
let sent: { method: string; path: string; body: unknown }[];

const stateWith = (done: NetworkGuideStepId[], skipped: NetworkGuideStepId[] = []): Guide => ({
  dismissed: false,
  steps: NETWORK_GUIDE_STEPS.map((id) => ({
    id,
    done: done.includes(id),
    skipped: skipped.includes(id),
  })),
});
const markDone = (id: NetworkGuideStepId) => {
  guide = {
    ...guide,
    steps: guide.steps.map((step) => (step.id === id ? { ...step, done: true } : step)),
  };
};

const ping: Probe = {
  id: 1,
  name: 'Ping',
  address: 'http://1.1.1.1',
  checkType: 'ping',
  checkInterval: null,
  expectedStatus: null,
  checkMatch: null,
  allowPrivate: false,
  isPublic: true,
  connectivityReference: false,
  agent: null,
};

/** Answers as the server does, for the routes the guide uses. */
function answer(method: string, path: string, body: Record<string, unknown>) {
  if (method !== 'GET') sent.push({ method, path, body });
  if (path === PATH) {
    if (method === 'PUT')
      guide = {
        dismissed: (body.dismissed as boolean | undefined) ?? guide.dismissed,
        steps: guide.steps.map((step) => ({
          ...step,
          skipped: (body.skipped as string[] | undefined)?.includes(step.id) ?? step.skipped,
        })),
      };
    return guide;
  }
  if (path === '/api/inventory/network-sources') return { sources, unlinked: [] };
  if (path === '/api/widget-sources/monitoring/connectivity')
    return { generatedAt: 1, items: [], total: 0 };
  if (path === '/api/inventory/choices')
    return {
      assets: [
        {
          uid: 'router',
          name: 'Synthetic router',
          kind: 'equipment',
          installed: true,
          device: true,
        },
      ],
    };
  if (path.startsWith('/api/probes')) {
    if (method === 'GET') return probes;
    markDone('internet');
    return { ...ping, ...body };
  }
  if (path === '/api/inventory/topology/links') {
    markDone('entry');
    return { id: 1 };
  }
  return null;
}

beforeEach(() => {
  setLocale('en');
  guide = stateWith([]);
  sources = [];
  probes = [];
  sent = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const { pathname } = new URL(input, 'http://localhost');
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      const found = answer(init?.method ?? 'GET', pathname, body);
      return found
        ? Response.json(found, { status: init?.method === 'POST' ? 201 : 200 })
        : Response.json({ error: 'internal-error' }, { status: 500 });
    }),
  );
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

function Screen() {
  const { guide: read } = useNetworkGuide();
  const { pathname, state } = useLocation();
  return (
    <>
      <output data-testid="at">{JSON.stringify({ pathname, state })}</output>
      <GuideButton onOverview />
      {read && !read.dismissed ? <NetworkGuide guide={read} /> : null}
    </>
  );
}
const show = () =>
  render(
    <MemoryRouter>
      <Screen />
    </MemoryRouter>,
  );
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const title = (name: string) => screen.findByRole('heading', { level: 3, name });
const writes = (path: string) => sent.filter((item) => item.path.startsWith(path));

it('adds the address a person chose, once, and goes on to the next step', async () => {
  show();
  await title('Know whether the internet is up');
  expect(sent).toEqual([]);
  fireEvent.click(screen.getByRole('radio', { name: '9.9.9.9' }));
  press('Start checking');
  const heading = await title('Connect what knows your network');
  expect(writes('/api/probes')).toEqual([
    {
      method: 'POST',
      path: '/api/probes',
      body: {
        name: 'Internet (9.9.9.9)',
        address: 'http://9.9.9.9',
        checkType: 'ping',
        connectivityReference: true,
      },
    },
  ]);
  expect(screen.getByRole('button', { name: 'Internet (Done)' })).toBeTruthy();
  expect(heading).toBeTruthy();
});

it('marks a ping that already exists instead of adding a second one', async () => {
  probes = [{ ...ping, id: 7, name: 'WAN', address: 'http://1.1.1.1/', checkInterval: 300 }];
  show();
  await title('Know whether the internet is up');
  press('Start checking');
  await waitFor(() => expect(writes('/api/probes')).toHaveLength(1));
  expect(writes('/api/probes')[0]).toMatchObject({
    method: 'PUT',
    path: '/api/probes/7',
    body: { name: 'WAN', checkInterval: 300, connectivityReference: true },
  });
});

it('refuses an address inside the network, which says nothing about the internet', async () => {
  show();
  await title('Know whether the internet is up');
  fireEvent.click(screen.getByRole('radio', { name: 'Other' }));
  const start = screen.getByRole<HTMLButtonElement>('button', { name: 'Start checking' });
  expect(start.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Address or name'), { target: { value: '192.168.0.1' } });
  expect(screen.getByRole('alert').textContent).toContain('inside your network');
  expect(start.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Address or name'), { target: { value: 'example.org' } });
  expect(start.disabled).toBe(false);
});

it('says what a source does not report before sending the person to connect it', async () => {
  guide = stateWith(['internet']);
  show();
  await title('Connect what knows your network');
  fireEvent.click(await screen.findByRole('radio', { name: 'Omada' }));
  expect(screen.getByText('Does not report the internet traffic')).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'Connect Omada' }));
  expect(JSON.parse(screen.getByTestId('at').textContent!)).toEqual({
    pathname: '/manage/integrations',
    state: { connect: 'omada', from: 'network-guide' },
  });
});

it('goes on without an integration, and then asks to register devices by hand', async () => {
  guide = stateWith(['internet'], ['house']);
  show();
  await title('Connect what knows your network');
  fireEvent.click(await screen.findByRole('radio', { name: 'None of these' }));
  press('Continue without an integration');
  await title('Register your devices');
  expect(sent).toEqual([{ method: 'PUT', path: PATH, body: { skipped: ['source', 'house'] } }]);
  expect(screen.getByRole('button', { name: 'Add device' })).toBeTruthy();
});

it('turns the collection on only after the consent is confirmed', async () => {
  guide = stateWith(['internet', 'source']);
  sources = [
    {
      connectionId: 3,
      name: 'Controller',
      provider: 'omada',
      collects: true,
      individual: false,
      records: 0,
      collection: null,
    },
  ];
  show();
  await title('See who is connected');
  press('Turn on collection: Controller');
  expect(await screen.findByText('Collect individual devices from Controller?')).toBeTruthy();
  expect(sent).toEqual([]);
});

it('records where the internet enters', async () => {
  guide = stateWith(['internet', 'devices', 'names'], ['source']);
  show();
  await title('Show where the internet enters');
  fireEvent.keyDown(await screen.findByRole('combobox'), { key: 'ArrowDown' });
  fireEvent.keyDown(await screen.findByRole('option', { name: 'Synthetic router' }), {
    key: 'Enter',
  });
  press('It is this one');
  await title('Draw your home');
  expect(writes('/api/inventory/topology')[0]!.body).toEqual({
    fromUid: 'router',
    to: { type: 'internet' },
    label: '',
  });
});

it('ends with where to look, hides, and comes back when asked', async () => {
  guide = stateWith(['internet', 'devices', 'names', 'entry'], ['source']);
  show();
  await title('Draw your home');
  press('Skip');
  await title('You know the way around');
  expect(screen.getByRole('link', { name: 'Events' }).getAttribute('href')).toBe('/network/events');
  expect(screen.queryByRole('button', { name: 'How to use' })).toBeNull();
  press('See my network');
  await waitFor(() => expect(screen.queryByRole('region')).toBeNull());
  press('How to use');
  await title('You know the way around');
  press('Go through the guide again');
  await title('Know whether the internet is up');
  press('Next step');
  await title('Connect what knows your network');
});

it('opens any step in Portuguese and says which are done', async () => {
  setLocale('pt-BR');
  guide = stateWith(['internet']);
  show();
  const nav = await screen.findByRole('navigation', { name: 'Passos do guia' });
  expect(within(nav).getByRole('button', { name: 'Internet (Feito)' })).toBeTruthy();
  fireEvent.click(within(nav).getByRole('button', { name: 'Planta da casa' }));
  await title('Desenhe sua casa');
  expect(
    within(nav).getByRole('button', { name: 'Planta da casa' }).getAttribute('aria-current'),
  ).toBe('step');
  expect(screen.getByRole('link', { name: 'Abrir o editor' }).getAttribute('href')).toBe(
    '/network/house',
  );
});
