// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Topology, TopologyLink, TopologyNode } from '@homora/contracts';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { searchTopology } from './topology-search';
import { TopologyView } from './topology-view';
import { buildForest, layout, NODE, RATED, visibleItems, type Item } from './tree';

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
  deviceType: null,
  linkType: null,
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
  signalDbm: null,
  signalPercent: null,
  traffic: null,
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

/** The same network once a person said the internet enters at the switch. */
const entered: Topology = {
  ...physical,
  nodes: [...physical.nodes, node('internet', 'Internet', { kind: 'internet', uid: null })],
  links: [
    ...physical.links,
    link('switch', 'internet', { kind: 'internet', label: 'ONT port', linkId: 11 }),
  ],
};

/** One WAN interface with a measured minute: 40 Mbps received, 8 sent. */
function traffic(pathname: string) {
  if (pathname.endsWith('/sources'))
    return Response.json({
      sources: [
        {
          connectionId: 2,
          name: 'Synthetic router',
          provider: 'openwrt',
          collects: true,
          recording: true,
          devices: [{ device: 'eth1', names: ['wan'], skipped: null }],
          attemptedAt: now,
          failure: null,
        },
      ],
    });
  return Response.json({
    period: '1h',
    from: now - 3_600_000,
    to: now,
    stepMs: 60_000,
    points: [{ at: now - 60_000, rxBytes: 300_000_000, txBytes: 60_000_000, coveredMs: 60_000 }],
    rxBytes: 300_000_000,
    txBytes: 60_000_000,
    coveredMs: 60_000,
  });
}

const measuredRate = (downloadBps: number, uploadBps: number): TopologyLink['traffic'] => ({
  node: 'desk',
  downloadBps,
  uploadBps,
  at: now,
  source: { connectionId: 1, name: 'Synthetic controller' },
});
const trafficked = (carried: TopologyLink['traffic']): Topology => ({
  ...physical,
  links: physical.links.map((item) =>
    item.from === 'desk' ? { ...item, traffic: carried } : item,
  ),
});
const measuredChild = (id: string) =>
  link(id, 'hub', { traffic: { ...measuredRate(9_000_000, 1_000_000)!, node: id } });
const bands = (map: HTMLElement) =>
  [...map.querySelectorAll('[data-band]')].map((path) => [
    (path as SVGElement).dataset.band,
    Number(path.getAttribute('stroke-width')),
  ]);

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
      if (pathname.startsWith('/api/network-traffic')) return traffic(pathname);
      if (pathname === '/api/inventory/choices')
        return Response.json({
          assets: [
            { uid: 'uid-desk', name: 'Desk', kind: 'equipment', installed: false, device: false },
            {
              uid: 'uid-switch',
              name: 'Switch',
              kind: 'equipment',
              installed: false,
              device: false,
            },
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
  it('draws a map of buttons and opens the recorded detail of the chosen one', async () => {
    serve({ physical });
    show();
    const map = await screen.findByRole('group', { name: /Diagram of the Physical view/u });
    expect(map.getAttribute('tabindex')).toBe('0');
    const desk = within(map).getByRole('button', { name: /^Desk/u });
    // A link a person added says so, not only by how its line is drawn.
    expect(desk.textContent).toMatch(/Link added by you/u);
    // What nothing joins is listed beside the map, never given a line.
    expect(within(map).queryByRole('button', { name: /^Loose/u })).toBeNull();
    expect(screen.getByRole('button', { name: 'Loose' })).toBeTruthy();
    fireEvent.click(desk);
    expect(desk.getAttribute('aria-pressed')).toBe('true');
    const detail = screen.getByRole('region', { name: 'Details of Desk' });
    expect(within(detail).getByRole('link', { name: 'Desk' }).getAttribute('href')).toBe(
      '/network/devices/uid-desk',
    );
    expect(within(detail).getByRole('link', { name: 'Cable to Switch' })).toBeTruthy();
    fireEvent.click(within(detail).getByRole('button', { name: 'Close details' }));
    expect(screen.queryByRole('region', { name: 'Details of Desk' })).toBeNull();
    expect(document.activeElement).toBe(desk);
    expect(screen.getByText(/is out of date\. That reading did not cover/u)).toBeTruthy();
  });

  it('draws a node with what its record says it is, or else a neutral drawing', async () => {
    serve({
      physical: {
        ...physical,
        nodes: physical.nodes.map((item) =>
          item.id === 'desk'
            ? { ...item, deviceType: 'mini-pc', linkType: 'wired' }
            : item.id === 'phone'
              ? { ...item, linkType: 'wifi' }
              : item,
        ),
      },
    });
    show();
    const map = await screen.findByRole('group', { name: /Diagram of/u });
    const drawn = (name: RegExp) =>
      within(map).getByRole('button', { name }).querySelector('svg')!.dataset.art;
    expect(drawn(/^Desk/u)).toBe('mini-pc');
    // How it connects says nothing about what it is.
    expect(drawn(/^Phone/u)).toBe('unknown');
    expect(drawn(/^Synthetic AP/u)).toBe('access-point');
  });

  it('keeps the internet on the map when the references cannot be read', async () => {
    // Nothing answers the connectivity references here.
    serve({ physical });
    show();
    const map = await screen.findByRole('group', { name: /Diagram of/u });
    const internet = await within(map).findByRole('link', { name: /Internet/u });
    expect(internet.textContent).toMatch(/Unknown/u);
    expect(screen.getByRole('alert').textContent).toMatch(/could not be read/u);
  });

  it('starts the tree at the internet once a person said where it enters', async () => {
    serve({ physical: entered });
    show();
    const map = await screen.findByRole('group', { name: /Diagram of/u });
    const internet = within(map).getByRole('button', { name: /^Internet/u });
    // Drawn once, as a node of the tree, and no longer standing apart.
    expect(within(map).queryByRole('link', { name: /Internet/u })).toBeNull();
    expect(screen.queryByText(/The internet stands apart/u)).toBeNull();
    // The WAN interface's last minute is written under the state the references give.
    await waitFor(() => expect(internet.textContent).toMatch(/^InternetUnknown↓40 ↑8 Mbps/u));
    const entry = within(map).getByRole('button', { name: /^Switch/u });
    expect(entry.textContent).toMatch(/Internet enters here.*Link added by you/u);
    expect(map.querySelectorAll('path[stroke-dasharray="7 5"]')).toHaveLength(2);
    fireEvent.click(internet);
    const detail = screen.getByRole('region', { name: 'Details of Internet' });
    expect(within(detail).getByRole('link', { name: 'Enters at Switch' })).toBeTruthy();
    expect(
      within(detail).getByRole('button', { name: 'End the link: Enters at Switch' }),
    ).toBeTruthy();
  });

  it('does not call the internet apart when a search only hides where it enters', async () => {
    serve({ physical: entered });
    show('/network/topology?q=Phone');
    const map = await screen.findByRole('group', { name: /Diagram of/u });
    expect(within(map).queryByRole('link', { name: /Internet/u })).toBeNull();
    expect(within(map).queryByRole('button', { name: /^Internet/u })).toBeNull();
    expect(screen.queryByText(/The internet stands apart/u)).toBeNull();
  });

  it('records and ends where the internet enters from the list form', async () => {
    const answers = { physical };
    const writes = serve(answers);
    show('/network/topology?as=list');
    fireEvent.click(await screen.findByRole('button', { name: 'Add internet entry' }));
    const form = await screen.findByRole('form', { name: 'Add internet entry' });
    const add = within(form).getByRole<HTMLButtonElement>('button', { name: 'Add' });
    // Nothing is assumed: the person has to choose the equipment.
    expect(add.disabled).toBe(true);
    fireEvent.keyDown(within(form).getByRole('combobox'), { key: 'ArrowDown' });
    fireEvent.keyDown(await screen.findByRole('option', { name: 'Switch' }), { key: 'Enter' });
    await waitFor(() => expect(add.disabled).toBe(false));
    answers.physical = entered;
    fireEvent.click(add);
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toMatchObject({
      path: '/api/inventory/topology/links',
      body: { fromUid: 'uid-switch', to: { type: 'internet' }, label: '' },
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // Each side of the link says it, and either can end it.
    expect(await screen.findByRole('link', { name: 'The internet enters here' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Enters at Switch' })).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'End the link: Switch: The internet enters here' }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'End link' }));
    await waitFor(() => expect(writes).toHaveLength(2));
    expect(writes[1]).toMatchObject({ path: '/api/inventory/topology/links/11/end' });
  });

  it('does not offer equipment the internet already enters at, in Portuguese too', async () => {
    setLocale('pt-BR');
    serve({ physical: entered });
    show('/network/topology?as=list');
    fireEvent.click(await screen.findByRole('button', { name: 'Informar entrada da internet' }));
    const form = await screen.findByRole('form', { name: 'Informar entrada da internet' });
    fireEvent.keyDown(within(form).getByRole('combobox'), { key: 'ArrowDown' });
    expect(await screen.findByRole('option', { name: 'Desk' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'Switch' })).toBeNull();
  });

  it('brings the detail into view when a node is chosen, not at every refresh', async () => {
    const answers: Partial<Record<Topology['view'], Topology>> = { physical };
    serve(answers);
    show();
    const scrolled = vi.fn<() => void>();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrolled;
    try {
      const map = await screen.findByRole('group', { name: /Diagram of/u });
      fireEvent.click(within(map).getByRole('button', { name: /^Desk/u }));
      expect(scrolled).toHaveBeenCalledTimes(1);
      answers.physical = {
        ...physical,
        nodes: physical.nodes.map((item) =>
          item.id === 'desk' ? { ...item, name: 'Writing desk' } : item,
        ),
      };
      await queryClient.invalidateQueries();
      expect(await screen.findByRole('region', { name: 'Details of Writing desk' })).toBeTruthy();
      expect(scrolled).toHaveBeenCalledTimes(1);
      fireEvent.click(within(map).getByRole('button', { name: /^Switch/u }));
      expect(scrolled).toHaveBeenCalledTimes(2);
    } finally {
      Element.prototype.scrollIntoView = original;
    }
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

  it('folds the clients of a crowded access point and opens them on request', async () => {
    const many = Array.from({ length: 400 }, (_, index) => node(`n${index}`, `Node ${index}`));
    serve({
      physical: {
        ...empty,
        nodes: [...many, node('hub', 'Hub')],
        links: many.map((item) => link(item.id, 'hub')),
      },
    });
    show();
    const map = await screen.findByRole('group', { name: /Diagram of/u });
    const group = within(map).getByRole('button', { name: /^400 items/u });
    expect(group.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(group);
    expect(within(map).getByRole('button', { name: /^400 items/u }).textContent).toMatch(
      /not drawn: search or use the list/u,
    );
    expect(map.querySelectorAll('[data-node]').length).toBeLessThanOrEqual(150);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Node 399' } });
    expect(await within(map).findByRole('button', { name: /^Node 399/u })).toBeTruthy();
  });

  it('lists what stays too large even folded', async () => {
    const pairs = Array.from({ length: 200 }, (_, index) => index);
    serve({
      physical: {
        ...empty,
        nodes: pairs.flatMap((index) => [node(`a${index}`, `A ${index}`), node(`b${index}`, `B`)]),
        links: pairs.map((index) => link(`a${index}`, `b${index}`)),
      },
    });
    show();
    expect(await screen.findByText(/400 items are too many to draw/u)).toBeTruthy();
    expect(screen.queryByRole('group', { name: /Diagram of/u })).toBeNull();
    expect(screen.getByText('Page 1 of 16')).toBeTruthy();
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

/** A house: a router, two access points and a switch, with clients shared among them. */
function house(clients: number) {
  const hubs = ['router', 'ap-1', 'ap-2', 'switch'];
  const nodes = [
    ...hubs.map((id) => node(id, id)),
    ...Array.from({ length: clients }, (_, index) => node(`c${index}`, `Client ${index}`)),
  ];
  const links = [
    ...hubs.slice(1).map((id) => link(id, 'router')),
    ...nodes.slice(hubs.length).map((item, index) => link(item.id, hubs[1 + (index % 3)]!)),
  ];
  return { nodes, links };
}

const overlapping = (points: { x: number; y: number }[]) =>
  points.some((a, index) =>
    points
      .slice(index + 1)
      .some((b) => Math.abs(a.x - b.x) < NODE.width && Math.abs(a.y - b.y) < NODE.height),
  );
const drawn = (items: Item[] | null) => items!.filter((item) => item.kind === 'node').length;

const placed = (children: number) => {
  const ids = Array.from({ length: children }, (_, index) => `c${index}`);
  const forest = buildForest({
    nodes: ['p', ...ids].map((id) => node(id, id)),
    links: ids.map((id) => link(id, 'p')),
  });
  return layout(visibleItems(forest, new Set())!).at;
};

describe('tree', () => {
  it('draws every device of a house and folds only a large one', () => {
    const small = visibleItems(buildForest(house(30)), new Set())!;
    expect(drawn(small)).toBe(34);
    expect(small.some((item) => item.kind === 'group')).toBe(false);
    const large = visibleItems(buildForest(house(250)), new Set())!;
    expect(large.length).toBeLessThanOrEqual(150);
    expect(large.filter((item) => item.kind === 'group')).toHaveLength(3);
    expect(overlapping([...layout(large).at.values()])).toBe(false);
  });

  it('keeps a device that stopped answering out of the fold', () => {
    const { nodes, links } = house(250);
    const down = [
      ...nodes.filter((item) => item.id !== 'c200'),
      node('c200', 'Client 200', { status: 'offline' }),
    ];
    const items = visibleItems(buildForest({ nodes: down, links }), new Set())!;
    expect(items.some((item) => item.id === 'c200')).toBe(true);
  });

  it('draws each node once through a cycle and keeps the closing link', () => {
    const forest = buildForest({
      nodes: ['a', 'b', 'c', 'd'].map((id) => node(id, id)),
      links: [link('a', 'b'), link('b', 'c'), link('c', 'a'), link('d', 'd')],
    });
    expect(visibleItems(forest, new Set())!.map((item) => item.id)).toHaveLength(3);
    expect(forest.extra).toHaveLength(1);
    expect(forest.loose.map((item) => item.id)).toEqual(['d']);
  });

  it('centres a parent over its children and keeps it near the top of a long list', () => {
    const few = placed(3);
    expect(few.get('p')!.y).toBe(few.get('c1')!.y);
    const many = placed(30);
    expect(many.get('p')!.y - many.get('c0')!.y).toBeLessThan(many.get('c29')!.y / 2);
  });

  it('shows some of an opened group when the drawing is already at its limit', () => {
    // A hub with 74 pairs under it and 20 leaves: folded, that is exactly 150 boxes.
    const pairs = Array.from({ length: 74 }, (_, index) => index);
    const leaves = Array.from({ length: 20 }, (_, index) => `leaf-${index}`);
    const forest = buildForest({
      nodes: ['hub', ...pairs.flatMap((index) => [`a${index}`, `b${index}`]), ...leaves].map((id) =>
        node(id, id),
      ),
      links: [
        ...pairs.flatMap((index) => [link(`a${index}`, 'hub'), link(`b${index}`, `a${index}`)]),
        ...leaves.map((id) => link(id, 'hub')),
      ],
    });
    expect(visibleItems(forest, new Set())).toHaveLength(150);
    const items = visibleItems(forest, new Set(['group:hub']))!;
    expect(items.find((item) => item.kind === 'group')).toMatchObject({ omitted: 12 });
    expect(items).toHaveLength(158);
  });

  it('walks a long chain without recursion', () => {
    const nodes = Array.from({ length: 20_000 }, (_, index) => node(`n${index}`, `n${index}`));
    const links = nodes.slice(1).map((item, index) => link(item.id, `n${index}`));
    const items = visibleItems(buildForest({ nodes, links }), new Set(), false, nodes.length)!;
    expect(items).toHaveLength(nodes.length);
    expect(layout(items).at.size).toBe(nodes.length);
  });

  it('draws received and sent beside a measured link, wider for more traffic', async () => {
    serve({ physical: trafficked(measuredRate(100_000_000, 1_000_000)) });
    show();
    const map = await screen.findByRole('group', { name: /Diagram of/u });
    expect(bands(map)).toEqual([
      ['down', 9],
      ['up', 2.25],
    ]);
    // The line that says who vouches for the link keeps its stroke.
    expect(map.querySelector('path[stroke-dasharray="7 5"]')!.getAttribute('stroke-width')).toBe(
      '1.5',
    );
    expect(within(map).getByRole('button', { name: /^Desk/u }).textContent).toMatch(
      /↓100 ↑1 Mbps5-minute average: 100 Mbps received, 1 Mbps sent/u,
    );
    expect(screen.getByText(/averages of the last 5 minutes/u)).toBeTruthy();
  });

  it('runs each band on a row of its own, however many lines start at the same node', async () => {
    serve({
      physical: {
        ...physical,
        nodes: ['hub', 'one', 'two'].map((id) => node(id, id)),
        links: [measuredChild('one'), measuredChild('two')],
      },
    });
    show();
    const map = await screen.findByRole('group', { name: /Diagram of/u });
    const stretches = [...map.querySelectorAll('[data-band="down"]')].map((path) => {
      // A straight horizontal run: the same height at both ends.
      const [, from, y, to] = /^M([\d.]+) ([\d.]+)L([\d.]+) \2$/u.exec(path.getAttribute('d')!)!;
      return { y: Number(y), length: Number(to) - Number(from) };
    });
    expect(stretches.map((stretch) => stretch.length)).toEqual([RATED.stub, RATED.stub]);
    expect(new Set(stretches.map((stretch) => stretch.y)).size).toBe(2);
    const left = (name: RegExp) =>
      Number.parseFloat(within(map).getByRole('button', { name }).style.left);
    expect(left(/^one/u) - left(/^hub/u)).toBe(NODE.width + RATED.gap);
  });

  it('fits five columns with traffic in the frame of a 1440 px screen', () => {
    // 1102 px is the frame there, less its scrollbar and the padding around the drawing.
    expect(5 * NODE.width + 4 * RATED.gap + 24).toBeLessThanOrEqual(1102 - 15);
  });

  it('says what is wrong before how a box hangs, and all of it in the title', async () => {
    serve({
      physical: {
        ...physical,
        nodes: [node('hub', 'Hub'), node('ap', 'Attic', { status: 'offline', unregistered: 1 })],
        links: [link('ap', 'hub')],
      },
    });
    show();
    const map = await screen.findByRole('group', { name: /Diagram of/u });
    const box = within(map).getByRole('button', { name: /^Attic/u });
    // Each warning has a line of its own: the box is too narrow to share it.
    expect([...box.querySelectorAll('[data-fact]')].map((line) => line.textContent)).toEqual([
      'Not answering',
      '+1 not registered',
      'Cable',
    ]);
    expect(box.getAttribute('title')).toBe('Attic · Not answering · +1 not registered · Cable');
    expect(box.style.height).toBe('72px');
  });

  it('writes a measured zero and draws no band for it', async () => {
    serve({ physical: trafficked(measuredRate(0, 0)) });
    show();
    const map = await screen.findByRole('group', { name: /Diagram of/u });
    expect(bands(map)).toEqual([]);
    expect(within(map).getByRole('button', { name: /^Desk/u }).textContent).toMatch(/↓0 ↑0 Mbps/u);
  });

  it('draws neither a band nor a zero where nothing was measured', async () => {
    serve({ physical });
    show();
    const map = await screen.findByRole('group', { name: /Diagram of/u });
    expect(bands(map)).toEqual([]);
    expect(map.textContent).not.toMatch(/Mbps/u);
  });

  it('gives the internet link the last minute of the one WAN interface', async () => {
    serve({ physical: entered });
    show();
    const map = await screen.findByRole('group', { name: /Diagram of/u });
    await within(map).findByText(/1-minute average: 40 Mbps received, 8 Mbps sent/u);
    expect(bands(map).map(([side]) => side)).toEqual(['down', 'up']);
  });

  it('collapses and expands what hangs from a node, and a search opens it', async () => {
    serve({ physical });
    show();
    const map = await screen.findByRole('group', { name: /Diagram of/u });
    const toggle = within(map).getByRole('button', { name: 'Collapse Switch' });
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(toggle);
    expect(within(map).queryByRole('button', { name: /^Desk/u })).toBeNull();
    expect(within(map).getByRole('button', { name: /^Switch/u }).textContent).toMatch(
      /1 item folded/u,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Expand all' }));
    expect(within(map).getByRole('button', { name: /^Desk/u })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse all' }));
    expect(within(map).queryByRole('button', { name: /^Desk/u })).toBeNull();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Desk' } });
    expect(await within(map).findByRole('button', { name: /^Desk/u })).toBeTruthy();
    expect(within(map).queryByRole('button', { name: /^Collapse/u })).toBeNull();
  });

  it('offers the actions of a node in a menu that the keyboard can open', async () => {
    serve({ physical });
    show();
    const map = await screen.findByRole('group', { name: /Diagram of/u });
    // The context menu key and Shift+F10 reach the page as this event.
    fireEvent.contextMenu(within(map).getByRole('button', { name: /^Switch/u }));
    const menu = await screen.findByRole('menu', { name: 'Switch' });
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Open record', 'Collapse group', 'Add a link from here']);
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Add a link from here' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(
        within(dialog).getByRole('combobox', { name: /^From/u }).textContent ||
          (within(dialog).getByRole('combobox', { name: /^From/u }) as HTMLSelectElement).value,
      ).toMatch(/Switch|uid-switch/u),
    );
  });
});
