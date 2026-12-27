// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type {
  DeviceSighting,
  ListedDevice,
  NetworkDevice,
  NetworkDeviceDetail,
} from '@homora/contracts';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { DeviceRate } from './device-figures';
import { DevicesView } from './devices-view';

const seenAt = Date.parse('2026-01-01T10:00:00.000Z');
const controller = { connectionId: 1, name: 'Synthetic controller' };

const box = {
  uid: 'synthetic-box-0001',
  name: 'Office box',
  icon: '',
  tags: ['office'],
  linkType: 'wired',
  deviceType: null,
  state: 'unknown',
  stateBasis: null,
  conflicts: [],
  addresses: [{ address: '192.0.2.10', network: null, origin: 'typed' }],
  macs: [],
  lastSeen: null,
  host: null,
  serviceCount: 0,
  connection: null,
  accessPoint: null,
  peer: null,
  attention: [],
} satisfies NetworkDevice;

const listed = { ...box, usage: null } satisfies ListedDevice;
const counts = {
  all: 1,
  online: 0,
  wifi: 0,
  wired: 1,
  attention: 0,
  onlineWifi: 0,
  onlineWired: 0,
  observed: 1,
};

const reading = {
  id: 7,
  source: controller,
  network: null,
  address: '192.0.2.44',
  mac: null,
  randomized: false,
  hostname: 'box',
  linkType: 'wifi',
  presence: true,
  accessPoint: 'Synthetic AP',
  band: '5',
  signalDbm: -61,
  signalPercent: 74,
  firstSeenAt: seenAt,
  lastSeenAt: seenAt,
  validUntil: seenAt + 60_000,
  endedAt: null,
  status: 'expired',
} satisfies DeviceSighting;

const detail = {
  ...listed,
  state: 'stale',
  conflicts: ['address-mismatch'],
  lastSeen: { at: seenAt, origin: 'source', name: controller.name },
  version: 1,
  notes: 'Under the desk',
  statedType: null,
  standalone: true,
  services: [],
  sightings: [reading],
} satisfies NetworkDeviceDetail;

const category = {
  uid: 'category-network',
  key: 'network',
  name: '',
  kind: 'equipment',
  fields: [],
  assetCount: 1,
  version: 1,
};

type Sent = { path: string; method: string };

function serve(
  options: {
    sources?: unknown;
    unlinked?: DeviceSighting[];
    device?: NetworkDeviceDetail;
    list?: ListedDevice;
    choices?: object[];
  } = {},
) {
  const sent: (Sent & { body?: unknown })[] = [];
  let removed = false;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input, 'http://localhost');
      const method = init?.method ?? 'GET';
      sent.push({
        path: `${url.pathname}${url.search}`,
        method,
        body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      });
      if (url.pathname === '/api/inventory/choices')
        return Response.json({ assets: options.choices ?? [] });
      if (url.pathname === '/api/inventory/categories')
        return Response.json({ categories: [category] });
      if (url.pathname === '/api/inventory/network-devices' && method === 'POST')
        return Response.json({ uid: box.uid }, { status: 201 });
      if (url.pathname === '/api/inventory/network-sources')
        return Response.json({
          sources: options.sources ?? [],
          unlinked: options.unlinked ?? [],
        });
      if (url.pathname === '/api/inventory/network-devices') {
        const items = url.searchParams.get('q') === 'nothing' ? [] : [options.list ?? listed];
        return Response.json({
          counts,
          attention: [],
          items,
          total: items.length,
          registered: 1,
          page: 1,
          pageSize: 25,
        });
      }
      if (url.pathname === `/api/inventory/network-devices/${box.uid}`) {
        if (method === 'DELETE') {
          removed = true;
          return Response.json({ ok: true });
        }
        return removed
          ? Response.json({ error: 'inventory-not-found' }, { status: 404 })
          : Response.json(options.device ?? detail);
      }
      return Response.json({ error: 'internal-error' }, { status: 500 });
    }),
  );
  return sent;
}

const show = (uid?: string, address = '/network/devices') =>
  render(
    <MemoryRouter initialEntries={[address]}>
      <DevicesView uid={uid} />
    </MemoryRouter>,
  );

beforeEach(() => {
  setLocale('en');
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('lists devices with no controller and says that nothing reports them', async () => {
  serve();
  show();
  const link = await screen.findByRole('link', { name: 'Office box' });
  expect(link.getAttribute('href')).toBe(`/network/devices/${box.uid}`);
  expect(screen.getByRole('button', { name: 'Add device' })).toBeTruthy();
  expect(await screen.findByText(/No connected source reports individual devices/)).toBeTruthy();
  expect(screen.queryByRole('checkbox')).toBeNull();
});

it.each([
  ['the chosen icon first', { icon: 'lucide:printer', deviceType: 'nas' }, 'svg.lucide-printer'],
  ['what the record says it is next', { icon: '', deviceType: 'nas' }, 'svg[data-art="nas"]'],
  ['and otherwise a neutral one', { icon: '', deviceType: null }, 'svg[data-art="unknown"]'],
] as const)('draws a device with %s', async (_, change, drawn) => {
  serve({ list: { ...listed, ...change } });
  show();
  const row = (await screen.findByRole('link', { name: 'Office box' })).closest('tr')!;
  await waitFor(() => expect(row.querySelector(drawn)).toBeTruthy());
});

it('offers the actions of a row in a menu that the keyboard can open', async () => {
  serve();
  show();
  const name = await screen.findByRole('link', { name: 'Office box' });
  // The context menu key and Shift+F10 reach the focused link as this event.
  fireEvent.contextMenu(name);
  const menu = await screen.findByRole('menu', { name: 'Office box' });
  const actions = within(menu).getAllByRole('menuitem');
  expect(actions.map((item) => item.textContent)).toEqual([
    'Open record',
    'See on the map',
    'Copy address',
    'Edit device',
  ]);
  expect(actions[1]!.getAttribute('href')).toBe('/network/topology?q=Office+box');
  fireEvent.click(actions[3]!);
  const dialog = await screen.findByRole('dialog', { name: 'Edit device' });
  expect(await within(dialog).findByRole('form', { name: 'Edit device' })).toBeTruthy();
  // Choosing an item of the menu is not a click on the row under it.
  expect(screen.getByRole('link', { name: 'Office box', hidden: true })).toBeTruthy();
});

it('searches from the address bar and clears back to the whole list', async () => {
  const sent = serve();
  show();
  await screen.findByRole('link', { name: 'Office box' });
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'nothing' } });
  expect(await screen.findByText('No device matches these filters.')).toBeTruthy();
  expect(sent.some((call) => call.path.includes('q=nothing'))).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(await screen.findByRole('link', { name: 'Office box' })).toBeTruthy();
});

it('shows one device with its notes, what was last said and what disagrees', async () => {
  serve();
  show(box.uid);
  expect(await screen.findByRole('heading', { name: 'Office box' })).toBeTruthy();
  expect(screen.getByText('Under the desk')).toBeTruthy();
  expect(screen.getAllByText(/Synthetic controller/).length).toBeGreaterThan(0);
  // Once on the device and once on the reading: past its validity, never presented as present.
  expect(screen.getAllByText('Out of date')).toHaveLength(2);
  expect(screen.getByText(/That does not mean it is off/)).toBeTruthy();
});

it('copies an address only sources know from the device page, without the row menu', async () => {
  const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue();
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  serve({
    device: {
      ...detail,
      addresses: [{ address: '192.0.2.40', origin: 'observed', network: null }],
    },
  });
  show(box.uid);
  fireEvent.click(await screen.findByRole('button', { name: 'Copy 192.0.2.40' }));
  expect(writeText).toHaveBeenCalledWith('192.0.2.40');
  expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy();
});

it.each([
  ['a source and the indicator disagree', ['presence'] as const],
  ['the indicator has no current answer', [] as const],
])('does not ask to link an indicator already linked when %s', async (_, conflicts) => {
  serve({
    device: {
      ...detail,
      state: 'unknown',
      conflicts: [...conflicts],
      services: [
        {
          monitorId: 3,
          name: 'Synthetic check',
          kind: 'service',
          primary: true,
          status: 'unavailable',
          stale: false,
          checkedAt: '2026-01-01T10:00:00.000Z',
        },
      ],
    },
  });
  show(box.uid);
  expect(await screen.findByText(/The availability indicator does not settle/)).toBeTruthy();
  expect(screen.queryByText(/Link a probe/)).toBeNull();
});

it('registers a device by hand and refuses a mistyped hardware address', async () => {
  const sent = serve();
  show();
  await screen.findByRole('link', { name: 'Office box' });
  fireEvent.click(screen.getByRole('button', { name: 'Add device' }));
  fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'Printer' } });
  const macs = screen.getByLabelText('MAC addresses');
  fireEvent.change(macs, { target: { value: 'nope' } });
  const save = screen.getByRole('button', { name: 'Save' });
  expect(save.hasAttribute('disabled')).toBe(true);
  expect(screen.getByText('Not a MAC address: nope')).toBeTruthy();
  fireEvent.change(macs, { target: { value: '00:00:5E:00:53:01' } });
  await waitFor(() => expect(save.hasAttribute('disabled')).toBe(false));
  fireEvent.click(save);
  await waitFor(() => expect(sent.some((call) => call.method === 'POST')).toBe(true));
  expect(sent.find((call) => call.method === 'POST')?.body).toMatchObject({
    name: 'Printer',
    categoryUid: category.uid,
    // Sent as typed; the server is what normalizes it.
    macs: ['00:00:5E:00:53:01'],
    hostUid: null,
  });
});

const choice = (name: string, device: boolean) => ({
  uid: `uid-${name}`,
  name,
  kind: 'equipment',
  installed: false,
  device,
});
/** Opens the list of a field, reads it and closes it again. */
async function optionsOf(label: string) {
  fireEvent.keyDown(screen.getByLabelText(label), { key: 'ArrowDown' });
  const options = (await screen.findAllByRole('option')).map((option) => option.textContent);
  fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
  return options;
}

it('offers to start only from equipment that is not a device yet', async () => {
  const sent = serve({ choices: [choice('Old switch', false), choice('Known switch', true)] });
  show();
  await screen.findByRole('link', { name: 'Office box' });
  fireEvent.click(screen.getByRole('button', { name: 'Add device' }));
  await screen.findByLabelText('Start from');
  await waitFor(() => expect(sent.some((call) => call.path.endsWith('/choices'))).toBe(true));
  await waitFor(async () =>
    expect(await optionsOf('Start from')).toEqual(['A new device', 'Old switch']),
  );
  // A device can still be the host of another.
  expect(await optionsOf('Host')).toContain('Known switch');
});

it('keeps showing the recorded host after it was archived', async () => {
  const sent = serve({
    device: { ...detail, host: { uid: 'uid-gone', name: 'Archived server' } },
    // Archived records are not among the choices.
    choices: [choice('Other server', false)],
  });
  show(box.uid);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
  await waitFor(() => expect(screen.getByLabelText('Host').textContent).toBe('Archived server'));
  expect(await optionsOf('Host')).toEqual(['None', 'Archived server', 'Other server']);
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(sent.find((call) => call.method === 'PUT')?.body).toMatchObject({
      hostUid: 'uid-gone',
    }),
  );
});

it('speaks Portuguese', async () => {
  setLocale('pt-BR');
  serve();
  show();
  expect(await screen.findByRole('button', { name: 'Adicionar dispositivo' })).toBeTruthy();
});

it('returns to the list after removing, though the device is read again meanwhile', async () => {
  serve();
  render(
    <MemoryRouter initialEntries={[`/network/devices/${box.uid}`]}>
      <Routes>
        <Route path="/network/devices" element={<DevicesView />} />
        <Route path="/network/devices/:uid" element={<DevicesView uid={box.uid} />} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Remove device' }));
  const confirm = await screen.findByRole('dialog');
  fireEvent.click(within(confirm).getByRole('button', { name: 'Remove device' }));
  expect(await screen.findByRole('button', { name: 'Add device' })).toBeTruthy();
});

it('shows unlinked readings a screenful at a time, with access point, band and signal', async () => {
  serve({
    unlinked: Array.from({ length: 25 }, (_, index) => ({
      ...reading,
      id: index + 1,
      hostname: `client-${index + 1}`,
      status: 'current' as const,
    })),
  });
  show();
  await screen.findByText('client-20');
  expect(screen.queryByText('client-21')).toBeNull();
  expect(screen.getAllByText(/Access point Synthetic AP · 5 GHz · -61 dBm/).length).toBe(20);
  fireEvent.click(screen.getByRole('button', { name: 'Show more (5 left)' }));
  // Every item can be judged, and the keyboard carries on from the first one revealed.
  expect(screen.getByRole('button', { name: /^Add as device: client-25,/ })).toBeTruthy();
  expect(document.activeElement?.getAttribute('aria-label')).toMatch(/: client-21,/);
});

it('names each source in its consent and erase buttons', async () => {
  const collected = { provider: 'synthetic', collects: true, records: 1, collection: null };
  serve({
    sources: [
      { ...collected, connectionId: 1, name: 'Site A', individual: true },
      { ...collected, connectionId: 2, name: 'Site B', individual: true },
    ],
  });
  show();
  expect(await screen.findByRole('button', { name: 'Turn off collection: Site A' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Turn off collection: Site B' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Erase collected history: Site B' }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByRole('button', { name: 'Erase: Site B' })).toBeTruthy();
});

it.each([
  ['the list', undefined, 'Add as device'],
  ['a device sheet', box.uid, 'Link to this device'],
])('names each waiting button after its item on %s', async (_, uid, action) => {
  const waiting = { ...reading, status: 'current' as const };
  serve({
    unlinked: [
      { ...waiting, id: 1, hostname: 'pixel', address: '192.0.2.51' },
      { ...waiting, id: 2, hostname: 'iphone', address: null, mac: '00:00:5e:00:53:02' },
      { ...waiting, id: 3, hostname: null, address: '192.0.2.53' },
    ],
  });
  show(uid);
  await screen.findByRole('button', { name: `${action}: pixel, 192.0.2.51` });
  expect(screen.getByRole('button', { name: `${action}: iphone, 00:00:5e:00:53:02` })).toBeTruthy();
  expect(screen.getByRole('button', { name: `${action}: Unnamed item, 192.0.2.53` })).toBeTruthy();
});

it('shows what a source measured and marks what nobody reported', async () => {
  const measured = {
    ...listed,
    uid: 'synthetic-tv-0001',
    name: 'Office television',
    linkType: 'wifi',
    state: 'online',
    stateBasis: 'source',
    connection: {
      source: controller,
      linkType: 'wifi',
      accessPoint: 'Synthetic AP',
      band: '5',
      signalDbm: -74,
      signalPercent: null,
    },
    attention: ['weak-signal'],
    usage: {
      source: controller,
      rate: { downloadBps: 8_000_000, uploadBps: 0, at: seenAt },
      hour: [
        ...Array.from({ length: 10 }, () => null),
        { downloadBps: 4_000_000, uploadBps: 1_000_000 },
        { downloadBps: 8_000_000, uploadBps: 0 },
      ],
      dayDownloadBytes: 3_000_000_000,
      dayUploadBytes: 0,
      dayCoveredMs: 600_000,
    },
  } satisfies ListedDevice;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      const { pathname } = new URL(input, 'http://localhost');
      if (pathname === '/api/inventory/network-devices')
        return Response.json({
          items: [measured, listed],
          total: 2,
          registered: 2,
          page: 1,
          pageSize: 25,
          counts: { ...counts, all: 2, online: 1, wifi: 1, attention: 1, onlineWifi: 1 },
          attention: [{ uid: measured.uid, name: measured.name, reasons: measured.attention }],
        });
      if (pathname === '/api/inventory/network-sources')
        return Response.json({ sources: [], unlinked: [] });
      return Response.json({ categories: [category] });
    }),
  );
  show();
  const row = (await screen.findByRole('link', { name: 'Office television' })).closest('tr')!;
  expect(within(row).getByText('Synthetic AP')).toBeTruthy();
  expect(within(row).getByText(/-74 dBm/)).toBeTruthy();
  // Nothing reports the other device, so its figures are absent and never zero.
  const quiet = screen.getByRole('link', { name: 'Office box' }).closest('tr')!;
  expect(within(quiet).queryByText(/^0( |$)/)).toBeNull();
  expect(within(quiet).getAllByText('Not reported').length).toBeGreaterThan(0);
  expect(screen.getByRole('radio', { name: /Attention\s*1/ })).toBeTruthy();
});

it('keeps a quick filter in the address and asks the server for it', async () => {
  const sent = serve();
  show();
  await screen.findByRole('link', { name: 'Office box' });
  fireEvent.click(screen.getByRole('radio', { name: /Attention/ }));
  await waitFor(() => expect(sent.some((call) => call.path.includes('attention=1'))).toBe(true));
});

it.each([
  ['en', true, 'Online', 'Access point connected, as reported by Synthetic controller.'],
  ['en', false, 'Not answering', 'Access point disconnected, as reported by Synthetic controller.'],
  ['pt-BR', true, 'Online', 'Ponto de acesso conectado, segundo Synthetic controller.'],
] as const)(
  '%s: names the controller behind the state of an access point (connected %s)',
  async (locale, connected, state, sentence) => {
    setLocale(locale);
    const reported = {
      state: connected ? 'online' : 'offline',
      stateBasis: 'source',
      accessPoint: { source: controller, connected },
    } as const;
    serve({
      list: { ...listed, ...reported },
      device: { ...detail, ...reported, conflicts: [] },
    });
    show();
    const row = (await screen.findByRole('link', { name: 'Office box' })).closest('tr')!;
    expect(within(row).getByText(state)).toBeTruthy();
    expect(
      within(row).getByText(
        locale === 'en' ? 'per Synthetic controller' : 'segundo Synthetic controller',
      ),
    ).toBeTruthy();
    cleanup();
    queryClient.clear();
    show(box.uid);
    expect(await screen.findByText(sentence)).toBeTruthy();
  },
);

it('does not write a slow rate as the zero of no traffic', () => {
  const usage = {
    source: controller,
    rate: { at: seenAt, downloadBps: 200, uploadBps: 0 },
    hour: [],
    dayDownloadBytes: 1500,
    dayUploadBytes: 0,
    dayCoveredMs: 300_000,
  };
  const { container } = render(<DeviceRate usage={usage} />);
  expect(container.textContent).toBe('↓ Download: <0.01↑ Upload: 0');
});
