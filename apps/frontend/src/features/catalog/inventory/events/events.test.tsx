// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { NetworkEventEntry, NetworkEvents } from '@homora/contracts';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { NetworkEventsView } from './events-view';

const now = Date.parse('2026-01-01T10:00:00.000Z');
const minute = 60_000;
const source = { connectionId: 1, name: 'Synthetic controller' };

const change = (more: object = {}): NetworkEventEntry => ({
  type: 'change',
  id: 'change-1',
  at: now - 2 * minute,
  since: now - 3 * minute,
  lastAt: now - 2 * minute,
  changes: 1,
  kind: 'left',
  present: false,
  source,
  client: { name: 'synthetic-phone', deviceUid: 'device-1' },
  fromAccessPoint: null,
  toAccessPoint: null,
  ...more,
});
const gap: NetworkEventEntry = {
  type: 'gap',
  id: 'unread-1',
  at: now - 40 * minute,
  until: now - 20 * minute,
  kind: 'unread',
  failure: 'auth',
  stretches: 1,
  source,
};
const incident: NetworkEventEntry = {
  type: 'incident',
  id: 'incident-7',
  at: now - 50 * minute,
  name: 'Synthetic panel',
  hasService: true,
  isHeartbeat: false,
  incident: {
    id: 7,
    serviceId: 3,
    startedAt: now - 50 * minute,
    endedAt: now - 45 * minute,
    reason: 'no-response',
    httpStatus: null,
    failedChecks: 2,
    origin: 'automatic',
  },
};

const answer = (more: Partial<NetworkEvents> = {}): NetworkEvents => ({
  from: now - 24 * 60 * minute,
  to: now,
  entries: [change(), gap, incident],
  truncated: false,
  sources: [{ ...source, consented: true, since: now - 60 * minute }],
  devices: [{ uid: 'device-1', name: 'Synthetic phone', icon: '', deviceType: null }],
  ...more,
});

function serve(response: NetworkEvents | null) {
  const searches: URLSearchParams[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      const { pathname, searchParams } = new URL(input, 'http://localhost');
      if (pathname === '/api/inventory/network-events' && response) {
        searches.push(searchParams);
        return Response.json(response);
      }
      if (pathname.endsWith('/updates')) return Response.json({ updates: [] });
      return Response.json({ error: 'internal-error' }, { status: 500 });
    }),
  );
  return searches;
}

const show = (path = '/network/events') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <NetworkEventsView />
    </MemoryRouter>,
  );
const rows = () =>
  within(screen.getByRole('list', { name: 'Events, newest first' })).getAllByRole('listitem');

beforeEach(() => setLocale('en'));
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('lists changes, gaps and incidents in one order, each with where it comes from', async () => {
  serve(answer());
  show();
  await screen.findByText('synthetic-phone is no longer listed as connected');
  const [left, unread, recorded] = rows();
  expect(left!.textContent).toContain('Source: Synthetic controller');
  expect(left!.textContent).toContain('Happened between');
  expect(unread!.textContent).toContain('No readings from');
  expect(unread!.textContent).toContain('What happened in this time is unknown.');
  expect(unread!.textContent).toContain('the source rejected the credential.');
  expect(recorded!.textContent).toContain('Synthetic panel: incident recovered');
  expect(recorded!.textContent).toContain('Source: Homora monitoring');
  expect(
    within(recorded!).getByRole('link', { name: 'Open service: Synthetic panel' }),
  ).toHaveProperty('href', 'http://localhost:3000/services/3');
});

it.each([
  ['Updates of incident 7', 'Incident timeline'],
  ['Investigate incident 7', 'Investigate incident'],
])('opens the incident from its entry and gives the focus back (%s)', async (name, title) => {
  serve(answer());
  show();
  const opener = await screen.findByRole('button', { name });
  opener.focus();
  fireEvent.click(opener);
  const dialog = await screen.findByRole('dialog');
  expect(dialog.textContent).toContain(title);
  fireEvent.keyDown(dialog, { key: 'Escape' });
  await waitFor(() => expect(document.activeElement).toBe(opener));
});

it('sends the filters of the address, and the ones chosen', async () => {
  const searches = serve(answer({ truncated: true }));
  show('/network/events?period=7d&category=presence&device=device-1');
  await screen.findByRole('list', { name: 'Events, newest first' });
  expect(Object.fromEntries(searches[0]!)).toEqual({
    period: '7d',
    category: 'presence',
    device: 'device-1',
    limit: '50',
  });
  fireEvent.click(screen.getByRole('button', { name: 'Show older entries' }));
  await waitFor(() => expect(searches.at(-1)!.get('limit')).toBe('100'));
  fireEvent.click(screen.getByRole('radio', { name: '30 days' }));
  await waitFor(() => expect(searches.at(-1)!.get('period')).toBe('30d'));
  expect(searches.at(-1)!.get('limit')).toBe('50');
});

it('explains having no source and still shows incidents', async () => {
  serve(answer({ entries: [incident], sources: [], devices: [] }));
  show();
  await screen.findByRole('heading', { name: 'No source reports clients' });
  expect(rows()).toHaveLength(1);
});

it('says collection is off, and that nothing was recorded', async () => {
  serve(answer({ entries: [], sources: [{ ...source, consented: false, since: null }] }));
  show();
  await screen.findByRole('heading', { name: 'Client collection is off' });
  expect(screen.getByText('Nothing recorded in this period.')).toBeTruthy();
});

it('offers to try again when events cannot be read', async () => {
  serve(null);
  show();
  expect((await screen.findByRole('alert')).textContent).toContain('Events could not be read.');
  expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
});

it('speaks Portuguese', async () => {
  setLocale('pt-BR');
  serve(
    answer({
      entries: [
        change({
          kind: 'roamed',
          changes: 3,
          fromAccessPoint: 'Sala',
          toAccessPoint: 'Escritório',
        }),
      ],
    }),
  );
  show();
  await screen.findByText(
    'synthetic-phone alternou entre Sala e Escritório, por último em Escritório',
  );
  expect(screen.getByText(/3 mudanças, a primeira em/)).toBeTruthy();
});

it('dates each row by the moment that places it in the list', async () => {
  const flapping = change({
    kind: 'intermittent',
    changes: 3,
    at: now - 40 * minute,
    lastAt: now - minute,
  });
  serve(answer({ entries: [flapping, gap] }));
  show();
  await screen.findByText(/3 changes, the first at/);
  const times = rows().map((row) => row.querySelector('time')!.dateTime);
  expect(times).toEqual(
    [now - minute, now - 20 * minute].map((time) => new Date(time).toISOString()),
  );
});

it('says that the bars count only what the filters chose', async () => {
  serve(answer({ entries: [incident] }));
  show('/network/events?category=connectivity&period=7d');
  const note = /Only the chosen category and device are counted/u;
  expect(await screen.findByRole('img', { name: note })).toBeTruthy();
  expect(screen.getByText(note)).toBeTruthy();
});

it('says nothing about filters when none is chosen', async () => {
  serve(answer());
  show('/network/events?period=7d');
  await screen.findByRole('img', { name: /entries in the period/u });
  expect(screen.queryByText(/Only the chosen category and device/u)).toBeNull();
});

const measurement: NetworkEventEntry = {
  type: 'measurement',
  id: 'measurement-1',
  at: now - 3 * 60 * minute,
  until: now - 2 * 60 * minute,
  reason: 'timeout',
  failing: 4,
  measured: 5,
  remote: false,
};
const shaded = (strip: HTMLElement) => strip.querySelectorAll('[class*="bg-warning"]').length;

it.each([
  ['Incidents', 'incidents', 'Only recorded incidents are counted.'],
  ['Internet', 'internet', 'Only incidents of external connectivity references are counted.'],
])('counts and explains only incidents under the %s filter', async (name, category, legend) => {
  const searches = serve(
    answer({
      entries: [incident, measurement],
      sources: [{ ...source, consented: true, since: now - 60 * minute }],
    }),
  );
  show('/network/events?period=7d');
  fireEvent.click(await screen.findByRole('radio', { name }));
  await waitFor(() => expect(searches.at(-1)!.get('category')).toBe(category));
  const strip = await screen.findByRole('img', { name: /1 incidents in the period, with 1/u });
  expect(strip.getAttribute('aria-label')).toContain(legend);
  expect(screen.getByText(new RegExp(legend.replace('.', '\\.'), 'u'))).toBeTruthy();
  // The shading is when Homora could not measure, an hour of the day here.
  expect(shaded(strip)).toBeGreaterThan(0);
  // What sources read limits nothing here.
  expect(screen.queryByText(/readings kept since/u)).toBeNull();
});

it('asks for an external reference under the Internet filter when none is marked', async () => {
  const connectivity = { generatedAt: now, items: [], total: 0 };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      const { pathname } = new URL(input, 'http://localhost');
      if (pathname === '/api/inventory/network-events')
        return Response.json(answer({ entries: [], sources: [] }));
      return Response.json(connectivity);
    }),
  );
  setLocale('pt-BR');
  show('/network/events?category=internet');
  expect(await screen.findByText('Nenhuma sondagem marcada como referência externa.')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Abrir sondas' }).getAttribute('href')).toBe(
    '/manage/probes',
  );
  expect(screen.queryByRole('heading', { name: /Nenhuma fonte/u })).toBeNull();
});

it('shows the day by the hour beside the list and narrows the list to one', async () => {
  serve(answer({ entries: [change(), { ...incident, at: now - 180 * minute }] }));
  show();
  const hours = await screen.findByRole('list', { name: 'Events by hour, newest first' });
  expect(within(hours).getAllByRole('listitem')).toHaveLength(24);
  expect(screen.queryByRole('img', { name: /entries in the period/u })).toBeNull();
  const all = rows().length;
  // The change is two minutes old; the incident falls three hours earlier.
  const chosen = within(hours).getAllByRole('button')[0]!;
  fireEvent.click(chosen);
  expect(chosen.getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByText(/^Showing the hour that starts at/u)).toBeTruthy();
  expect(rows().length).toBeLessThan(all);
  fireEvent.click(screen.getByRole('button', { name: 'Whole day' }));
  expect(rows()).toHaveLength(all);
});

it('draws a client as its record says, and an unlinked one with the neutral drawing', async () => {
  serve(
    answer({
      entries: [
        change(),
        change({ id: 'change-2', client: { name: 'synthetic-guest', deviceUid: null } }),
      ],
      devices: [{ uid: 'device-1', name: 'Synthetic phone', icon: '', deviceType: 'phone' }],
    }),
  );
  show();
  await screen.findByText(/synthetic-guest/u);
  expect(rows().map((row) => row.querySelector<SVGElement>('svg[data-art]')!.dataset.art)).toEqual([
    'phone',
    'unknown',
  ]);
});

it.each(['en', 'pt-BR'] as const)(
  'heads an hour with a time, not a bare number (%s)',
  async (locale) => {
    setLocale(locale);
    serve(answer());
    show();
    // The three entries fall in one hour, so one heading covers them.
    const headings = await screen.findAllByRole('heading', { level: 3 });
    expect(headings).toHaveLength(1);
    expect(headings[0]!.textContent).toMatch(/\d:00(\s[AP]M)?$/u);
  },
);
