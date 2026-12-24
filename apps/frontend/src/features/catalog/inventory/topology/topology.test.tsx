// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Topology, TopologyLink, TopologyNode } from '@homora/contracts';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { layoutTopology, NODE } from './topology-layout';
import { searchTopology } from './topology-search';
import { TopologyView } from './topology-view';

const now = Date.parse('2026-01-01T10:00:00.000Z');

const node = (id: string, name: string, more: Partial<TopologyNode> = {}): TopologyNode => ({
  id,
  kind: 'device',
  name,
  detail: null,
  uid: `uid-${id}`,
  serviceId: null,
  accessPoints: [],
  icon: '',
  status: null,
  conflicts: [],
  unregistered: 0,
  ...more,
});
const link = (from: string, to: string, more: Partial<TopologyLink> = {}): TopologyLink => ({
  id: `${from}-${to}`,
  from,
  to,
  kind: 'cable',
  origin: 'manual-link',
  confirmation: 'confirmed',
  source: null,
  since: now,
  reportedSince: null,
  seenAt: null,
  validUntil: null,
  stale: false,
  label: '',
  band: null,
  linkId: 7,
  conflicts: [],
  ...more,
});

const physical: Topology = {
  view: 'physical',
  generatedAt: now,
  nodes: [
    node('desk', 'Desk'),
    node('phone', 'Phone', { status: 'stale', conflicts: ['mac-shared'] }),
    node('ap', 'Synthetic AP', {
      kind: 'access-point',
      uid: null,
      accessPoints: [{ connectionId: 1, key: 'ap-1', name: 'Synthetic AP', linkId: null }],
      unregistered: 2,
    }),
    node('switch', 'Switch', { kind: 'equipment' }),
    node('loose', 'Loose'),
  ],
  links: [
    link('desk', 'switch', { label: 'port 3' }),
    link('phone', 'ap', {
      kind: 'wireless',
      origin: 'source',
      confirmation: 'observed',
      source: { connectionId: 1, name: 'Synthetic controller' },
      stale: true,
      since: null,
      reportedSince: now,
      seenAt: now,
      linkId: null,
      conflicts: ['sources-disagree'],
    }),
  ],
  ended: [
    {
      linkId: 3,
      fromName: 'Desk',
      toName: 'Loose',
      kind: 'cable',
      label: '',
      since: now - 1000,
      until: now,
    },
  ],
  sources: [
    {
      connectionId: 1,
      name: 'Synthetic controller',
      state: 'stale',
      partial: true,
      observedAt: now,
    },
  ],
  ambiguousAddresses: 0,
};

const empty: Topology = { ...physical, nodes: [], links: [], ended: [], sources: [] };

function serve(answers: Partial<Record<Topology['view'], Topology | null>>) {
  const writes: { path: string; method: string; body: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const { pathname, searchParams } = new URL(input, 'http://localhost');
      if (init?.method && init.method !== 'GET') {
        writes.push({
          path: pathname,
          method: init.method,
          body: init.body ? JSON.parse(init.body as string) : null,
        });
        return pathname.endsWith('/links')
          ? Response.json({ id: 1 }, { status: 201 })
          : Response.json({ ok: true });
      }
      if (pathname === '/api/inventory/choices')
        return Response.json({
          assets: [
            { uid: 'uid-desk', name: 'Desk', kind: 'equipment', installed: false },
            { uid: 'uid-switch', name: 'Switch', kind: 'equipment', installed: false },
          ],
          locations: [],
          racks: [],
          categories: [],
        });
      const answer = answers[searchParams.get('view') as Topology['view']];
      return answer
        ? Response.json(answer)
        : Response.json({ error: 'internal-error' }, { status: 500 });
    }),
  );
  return writes;
}

const show = (path = '/network/topology') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <TopologyView onOpenMap={() => {}} />
    </MemoryRouter>,
  );

beforeEach(() => setLocale('en'));
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

describe('the topology view', () => {
  it('draws nodes as links to their records and says what limits the picture', async () => {
    serve({ physical });
    show();
    const diagram = await screen.findByRole('group', { name: /Diagram of the Physical view/u });
    const href = (name: RegExp) => within(diagram).getByRole('link', { name }).getAttribute('href');
    expect(href(/^Desk/u)).toBe('/network/devices/uid-desk');
    expect(href(/^Switch/u)).toBe('/inventory/assets/uid-switch');
    expect(href(/^Synthetic AP/u)).toBe('/network/wifi');
    expect(diagram.getAttribute('tabindex')).toBe('0');
    expect(screen.getByText(/is out of date\. That reading did not cover/u)).toBeTruthy();
  });

  it('lists every link in words, with its origin, validity, conflicts and orphans', async () => {
    serve({ physical });
    show('/network/topology?as=list');
    const joined = await screen.findByRole('region', { name: 'Joined items' });
    expect(within(joined).getByRole('link', { name: 'Cable to Switch' })).toBeTruthy();
    expect(within(joined).getByText(/Confirmed: added here/u)).toBeTruthy();
    expect(
      within(joined).getByText(/Observed, not confirmed: reported by Synthetic controller/u),
    ).toBeTruthy();
    expect(within(joined).getByText(/· Out of date$/u)).toBeTruthy();
    expect(within(joined).getByText('Sources disagree')).toBeTruthy();
    expect(within(joined).getByText('2 wireless clients here are not registered.')).toBeTruthy();
    expect(within(joined).getByText(/Another device has the same MAC address/u)).toBeTruthy();
    const alone = screen.getByRole('region', { name: 'Not joined to anything in this view' });
    expect(within(alone).getByRole('link', { name: 'Loose' })).toBeTruthy();
    expect(screen.getByText(/Desk and Loose: from/u)).toBeTruthy();
  });

  it.each([
    ['en', 'wireless', /Synthetic controller has reported the same access point since/u],
    ['en', 'address', /Synthetic controller has reported this address since/u],
    ['pt-BR', 'wireless', /Synthetic controller informa o mesmo ponto de acesso desde/u],
    ['pt-BR', 'address', /Synthetic controller informa este endereço desde/u],
  ] as const)('%s: dates what the source reports, not the %s link', async (locale, kind, text) => {
    setLocale(locale);
    const reported = { ...physical.links[1]!, kind, stale: false, conflicts: [] };
    serve({ physical: { ...physical, links: [reported] } });
    const { container } = show('/network/topology?as=list');
    await waitFor(() => expect(container.textContent).toMatch(text));
    expect(container.textContent).not.toMatch(/Since |Desde |No start time|Não há início/u);
  });

  it('names an ended access point identification for what it was', async () => {
    const identification = {
      ...physical.ended[0]!,
      fromName: 'Room AP',
      toName: 'Synthetic controller',
      kind: 'access-point' as const,
    };
    serve({ physical: { ...physical, ended: [identification] } });
    show('/network/topology?as=list');
    expect(
      await screen.findByText(/^Room AP as an access point of Synthetic controller: from/u),
    ).toBeTruthy();
  });

  it('records a link and ends one after asking', async () => {
    const writes = serve({ physical });
    show('/network/topology?as=list');
    fireEvent.click(
      await screen.findByRole('button', { name: 'End the link: Desk: Cable to Switch' }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'End link' }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toMatchObject({ path: '/api/inventory/topology/links/7/end' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'Add link' }));
    const form = await screen.findByRole('form', { name: 'Add link' });
    const add = within(form).getByRole('button', { name: 'Add' });
    // Both ends are needed before anything is sent.
    expect((add as HTMLButtonElement).disabled).toBe(true);
  });

  it('moves the keyboard to the heading when ending a link removes its button', async () => {
    const answers = { physical };
    serve(answers);
    show('/network/topology?as=list');
    fireEvent.click(
      await screen.findByRole('button', { name: 'End the link: Desk: Cable to Switch' }),
    );
    answers.physical = { ...physical, links: physical.links.slice(1) };
    fireEvent.click(await screen.findByRole('button', { name: 'End link' }));
    // The page is hidden from queries while the dialog is up, so the heading is looked up after.
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Topology' })),
    );
  });

  it.each([
    ['physical', 'No devices yet', 'Open Devices', '/network/devices'],
    ['logical', 'No segments or devices yet', 'Open the address plan', '/inventory/network'],
    ['services', 'No services yet', 'Open services', '/services'],
  ] as const)('explains an empty %s view', async (view, text, action, href) => {
    serve({ [view]: { ...empty, view } });
    show(`/network/topology?view=${view}`);
    expect(await screen.findByText(new RegExp(text, 'u'))).toBeTruthy();
    expect(screen.getByRole('link', { name: action }).getAttribute('href')).toBe(href);
    // Services come from records alone, so no source is mentioned there.
    expect(screen.queryAllByText(/No connection reports/u)).toHaveLength(
      view === 'services' ? 0 : 1,
    );
  });

  it('offers a retry when it cannot be read', async () => {
    serve({ physical: null });
    show();
    expect(await screen.findByText('The topology could not be read.')).toBeTruthy();
  });

  it('switches view and speaks Portuguese', async () => {
    setLocale('pt-BR');
    serve({ physical, services: { ...empty, view: 'services' } });
    show();
    expect(await screen.findByText(/Synthetic controller: a última leitura/u)).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Serviços' }));
    expect(await screen.findByText(/Ainda não há serviços/u)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Abrir o mapa de serviços' })).toBeTruthy();
  });

  it('lists a network too large to draw, and draws what a search narrows it to', async () => {
    const many = Array.from({ length: 400 }, (_, index) => node(`n${index}`, `Node ${index}`));
    serve({
      physical: {
        ...empty,
        nodes: [...many, node('hub', 'Hub')],
        links: many.map((item) => link(item.id, 'hub')),
      },
    });
    show();
    expect(await screen.findByText(/401 items are too many to draw/u)).toBeTruthy();
    expect(screen.queryByRole('group', { name: /Diagram of/u })).toBeNull();
    expect(screen.getByText('Page 1 of 17')).toBeTruthy();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Node 399' } });
    expect(await screen.findByRole('group', { name: /Diagram of/u })).toBeTruthy();
  });
});

const searchNames = (search: string) =>
  searchTopology(physical, search).nodes.map((item) => item.name);

describe('search', () => {
  it('keeps a match, what it joins and the link labels that match', () => {
    expect(searchNames('desk')).toEqual(['Desk', 'Switch']);
    expect(searchNames('port 3')).toEqual(['Desk', 'Switch']);
    expect(searchNames('loose')).toEqual(['Loose']);
    expect(searchNames('nothing')).toEqual([]);
  });
});

const overlapping = (points: { x: number; y: number }[]) =>
  points.some((a, index) =>
    points
      .slice(index + 1)
      .some((b) => Math.abs(a.x - b.x) < NODE.width && Math.abs(a.y - b.y) < NODE.height),
  );
const ids = (count: number) => Array.from({ length: count }, (_, index) => `n${index}`);

describe('layout', () => {
  it('places cycles, separate groups and orphans once each, without overlap', () => {
    const lines = [
      { from: 'n0', to: 'n1' },
      { from: 'n1', to: 'n2' },
      { from: 'n2', to: 'n0' },
      { from: 'n3', to: 'n4' },
      { from: 'n4', to: 'n4' },
    ];
    const { at, width, height } = layoutTopology(ids(9), lines);
    expect(at.size).toBe(9);
    const points = [...at.values()];
    expect(overlapping(points)).toBe(false);
    expect(width).toBeGreaterThan(0);
    expect(height).toBeGreaterThan(0);
    expect(layoutTopology(ids(9), lines).at).toEqual(at);
  });

  it('handles a long chain and a wide star without recursion limits', () => {
    const chain = ids(20_000);
    const lines = chain.slice(1).map((id, index) => ({ from: chain[index]!, to: id }));
    expect(layoutTopology(chain, lines).at.size).toBe(chain.length);
    const star = ids(150);
    const spokes = star.slice(1).map((id) => ({ from: id, to: 'n0' }));
    expect(overlapping([...layoutTopology(star, spokes).at.values()])).toBe(false);
  });
});
