import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createTestSession } from '../../../test-support/test-auth.js';
import { createVault } from '../../../core/vault.js';
import { createApp } from '../../../app.js';
import { createMcp } from '../../agents/mcp/index.js';
import { createIntegrationConnections } from '../../integrations/connections/integration-connections.js';
import { createProposalService } from '../../agents/proposals/index.js';
import { createServiceConfiguration } from '../service-configuration.js';
import {
  agentAddresses,
  configAddresses,
  usableAddress,
} from '@homora/integrations/proxmox/inventory';
import {
  cardAddresses,
  describeEvidence,
  rankSuggestions,
  type AddressOrigin,
  type GuestFacts,
} from './host-suggestions.js';
import { getAuthorizedResponse } from '../../../core/network/index.js';

// oxlint-disable-next-line typescript/no-floating-promises -- Bun awaits the hoisted mock factory.
vi.mock('../../../core/network/network-request.js', () => ({
  getAuthorizedResponse: vi.fn<typeof getAuthorizedResponse>(),
}));

type Lookup = (hostname: string) => Promise<{ address: string; family: number }[]>;
afterEach(() => vi.restoreAllMocks());

const guest = (vmid: number, patch: Partial<GuestFacts> = {}): GuestFacts => ({
  connectionId: 1,
  node: 'pve1',
  vmid,
  type: 'lxc',
  name: `ct${vmid}`,
  status: 'running',
  config: [],
  agent: [],
  ...patch,
});
const primaryOrigin: AddressOrigin = { kind: 'url' };
const address = (value: string, origin: AddressOrigin = primaryOrigin) => ({
  address: value,
  origin,
});
const link = (url: string, name = ''): { url: string; name: string; type: null } => ({
  url,
  name,
  type: null,
});

it('parses static addresses and guest-agent addresses, ignoring dhcp, loopback and link-local', () => {
  expect(
    configAddresses('lxc', {
      net0: 'name=eth0,bridge=vmbr0,ip=192.168.1.5/24,gw=192.168.1.1,ip6=fd00::5/64',
      net1: 'name=eth1,ip=dhcp',
      memory: 512,
    }),
  ).toEqual(['192.168.1.5', 'fd00::5']);
  expect(
    configAddresses('qemu', { ipconfig0: 'ip=10.0.0.7/24,gw=10.0.0.1', net0: 'ip=1.1.1.1' }),
  ).toEqual(['10.0.0.7']);
  expect(configAddresses('lxc', null)).toEqual([]);
  expect(
    agentAddresses({
      result: [
        { name: 'lo', 'ip-addresses': [{ 'ip-address': '127.0.0.1' }] },
        {
          name: 'eth0',
          'ip-addresses': [{ 'ip-address': '10.0.0.7' }, { 'ip-address': 'fe80::1' }],
        },
      ],
    }),
  ).toEqual(['10.0.0.7']);
  expect(usableAddress('169.254.1.1')).toBeNull();
  expect(usableAddress('nope')).toBeNull();
});

it('ranks by independent signals: strong, medium, none, never by name', () => {
  const cards = [
    { id: 1, addresses: [address('10.0.0.7')] },
    { id: 2, addresses: [address('10.0.0.8')] },
    { id: 3, addresses: [address('10.0.0.9')] },
    { id: 4, addresses: [] },
  ];
  const guests = [
    guest(100, { type: 'qemu', config: ['10.0.0.7'], agent: ['10.0.0.7'] }),
    guest(101, { config: ['10.0.0.8'] }),
    // Same name as the card, but no signal: not a candidate.
    guest(102, { name: 'service-3' }),
  ];
  const [strong, medium, none, empty] = rankSuggestions(cards, guests);
  expect(strong.candidates[0]).toMatchObject({ strength: 'strong', host: { vmid: 100 } });
  expect(strong.candidates[0].evidence.map((item) => item.kind)).toEqual([
    'config-address',
    'guest-agent',
  ]);
  expect(medium.candidates[0]).toMatchObject({ strength: 'medium', host: { vmid: 101 } });
  expect(none.candidates).toEqual([]);
  expect(empty.candidates).toEqual([]);
});

it('counts a Docker association as a separate signal and flags conflicting evidence', () => {
  const [docker] = rankSuggestions(
    [{ id: 1, addresses: [address('10.0.0.7')] }],
    [guest(100, { config: ['10.0.0.7'], dockerServiceIds: [1] })],
  );
  expect(docker.candidates[0].strength).toBe('strong');
  const [tie] = rankSuggestions(
    [{ id: 1, addresses: [address('10.0.0.7')] }],
    [
      guest(100, { config: ['10.0.0.7'], agent: ['10.0.0.7'] }),
      guest(101, { config: ['10.0.0.7'], agent: ['10.0.0.7'] }),
    ],
  );
  expect(tie.candidates.map((item) => [item.strength, item.ambiguous])).toEqual([
    ['medium', true],
    ['medium', true],
  ]);
  const [wins] = rankSuggestions(
    [{ id: 1, addresses: [address('10.0.0.7')] }],
    [
      guest(100, { config: ['10.0.0.7'], agent: ['10.0.0.7'] }),
      guest(101, { config: ['10.0.0.7'] }),
    ],
  );
  expect(wins.candidates[0]).toMatchObject({ strength: 'strong', ambiguous: false });
});

it('does not suggest a dismissed guest for that card only', () => {
  const guests = [guest(100, { config: ['10.0.0.7'] })];
  const cards = [
    { id: 1, addresses: [address('10.0.0.7')] },
    { id: 2, addresses: [address('10.0.0.7')] },
  ];
  const [one, two] = rankSuggestions(cards, guests, new Set(['1:1:lxc:100']));
  expect(one.candidates).toEqual([]);
  expect(two.candidates).toHaveLength(1);
});

it('uses the outbound policy for hostnames and treats a block as no signal', async () => {
  const resolver = vi.fn<Lookup>(async () => [{ address: '192.168.1.5', family: 4 }]);
  // IP literal: no lookup at all.
  expect(
    await cardAddresses({ url: 'http://10.0.0.7:8080/', allowPrivate: false }, resolver),
  ).toEqual([address('10.0.0.7')]);
  expect(resolver).not.toHaveBeenCalled();
  // Hostname resolving to a private address without authorization: policy blocks, no signal.
  expect(await cardAddresses({ url: 'http://pihole.lan/', allowPrivate: false }, resolver)).toEqual(
    [],
  );
  // Authorized by the card itself: the address becomes a signal.
  expect(await cardAddresses({ url: 'http://pihole.lan/', allowPrivate: true }, resolver)).toEqual([
    address('192.168.1.5'),
  ]);
  // Failed lookup: absent, no error.
  const failing = vi.fn<Lookup>(async () => {
    throw new Error('ENOTFOUND');
  });
  expect(await cardAddresses({ url: 'http://gone.lan/', allowPrivate: true }, failing)).toEqual([]);
  expect(await cardAddresses({ url: 'not a url', allowPrivate: true }, resolver)).toEqual([]);
});

it('uses a private link when the public URL does not match, and keeps one copy of a repeated address', async () => {
  const resolver = vi.fn<Lookup>(async (hostname) => [
    { address: hostname === 'app.example' ? '8.8.8.8' : '10.0.0.7', family: 4 },
  ]);
  const card = {
    url: 'https://app.example/',
    allowPrivate: false,
    links: [link('http://10.0.0.7:8080/', 'LAN'), link('not a url'), link('/relative')],
  };
  // Literal private IP on a link is a signal even without allowPrivate. The public name is not.
  expect(await cardAddresses(card, resolver)).toEqual([
    address('8.8.8.8'),
    address('10.0.0.7', { kind: 'link', label: 'LAN' }),
  ]);
  const [matched] = rankSuggestions(
    [{ id: 1, addresses: await cardAddresses(card, resolver) }],
    [guest(101, { config: ['10.0.0.7'] })],
  );
  expect(matched.candidates[0]).toMatchObject({
    strength: 'medium',
    host: { vmid: 101 },
    evidence: [
      { kind: 'config-address', address: '10.0.0.7', origin: { kind: 'link', label: 'LAN' } },
    ],
  });
  expect(describeEvidence(matched.candidates[0].evidence[0])).toBe(
    'The service address 10.0.0.7 from the link "LAN" is configured on the guest.',
  );

  // The same address on the URL and a link counts once, and the primary URL is the origin.
  expect(
    await cardAddresses(
      {
        url: 'http://10.0.0.7/',
        allowPrivate: false,
        links: [link('http://10.0.0.7:9090/', 'LAN')],
      },
      resolver,
    ),
  ).toEqual([address('10.0.0.7')]);

  // A private hostname on a link stays blocked unless the card allows private networks.
  const named = vi.fn<Lookup>(async (hostname) => [
    { address: hostname === 'app.example' ? '8.8.8.8' : '10.0.0.7', family: 4 },
  ]);
  expect(
    await cardAddresses(
      {
        url: 'https://app.example/',
        allowPrivate: false,
        links: [link('http://lan.example/', 'LAN')],
      },
      named,
    ),
  ).toEqual([address('8.8.8.8')]);
  expect(
    await cardAddresses(
      {
        url: 'https://app.example/',
        allowPrivate: true,
        links: [link('http://lan.example/', 'LAN')],
      },
      named,
    ),
  ).toEqual([address('8.8.8.8'), address('10.0.0.7', { kind: 'link', label: 'LAN' })]);
});

it('ignores links past the cap, shares a lookup, and flags two different link addresses as a tie', async () => {
  const resolver = vi.fn<Lookup>(async () => [{ address: '8.8.8.8', family: 4 }]);
  const extra = Array.from({ length: 10 }, (_, index) =>
    link(`http://10.1.0.${index}/`, `n${index}`),
  );
  expect(
    await cardAddresses(
      {
        url: 'https://app.example/',
        allowPrivate: false,
        links: [...extra, link('http://10.0.0.7/', 'overflow')],
      },
      resolver,
    ),
  ).toEqual([
    address('8.8.8.8'),
    ...extra.map((item) => address(new URL(item.url).hostname, { kind: 'link', label: item.name })),
  ]);
  expect(resolver).toHaveBeenCalledTimes(1);

  const cache = new Map<string, Promise<string | null>>();
  await cardAddresses(
    {
      url: 'https://app.example/',
      allowPrivate: true,
      links: [link('https://app.example/admin', 'Admin')],
    },
    resolver,
    cache,
  );
  await cardAddresses({ url: 'https://app.example/other', allowPrivate: true }, resolver, cache);
  expect(resolver).toHaveBeenCalledTimes(2);

  const [tie] = rankSuggestions(
    [
      {
        id: 1,
        addresses: [
          address('10.0.0.7', { kind: 'link', label: 'LAN' }),
          address('10.0.0.8', { kind: 'link', label: 'Admin' }),
        ],
      },
    ],
    [guest(100, { config: ['10.0.0.7'] }), guest(101, { config: ['10.0.0.8'] })],
  );
  expect(tie.candidates.map((item) => [item.host.vmid, item.ambiguous, item.strength])).toEqual([
    [100, true, 'medium'],
    [101, true, 'medium'],
  ]);
  expect(describeEvidence({ kind: 'docker-source' })).toBe(
    'A Docker discovery source tied to this guest reports a matching container.',
  );
});

const resources = [
  { type: 'node', node: 'pve1', status: 'online' },
  { type: 'lxc', vmid: 101, name: 'dns', node: 'pve1', status: 'running' },
  { type: 'qemu', vmid: 100, name: 'nas', node: 'pve1', status: 'running' },
];
const reply = (data: unknown, status = 200) => ({ status, body: JSON.stringify({ data }) });

function mockProxmox(agentAllowed: boolean) {
  vi.mocked(getAuthorizedResponse).mockImplementation(async (url) => {
    const path = new URL(String(url)).pathname;
    if (path.endsWith('/cluster/resources')) return reply(resources);
    if (path.endsWith('/lxc/101/config')) return reply({ net0: 'name=eth0,ip=10.0.0.7/24' });
    if (path.endsWith('/qemu/100/config')) return reply({ ipconfig0: 'ip=10.0.0.9/24' });
    if (path.endsWith('/qemu/100/agent/network-get-interfaces'))
      return agentAllowed
        ? reply({ result: [{ name: 'eth0', 'ip-addresses': [{ 'ip-address': '10.0.0.9' }] }] })
        : { status: 403, body: '{}' };
    return { status: 404, body: '{}' };
  });
}

const proxmoxCalls = () =>
  vi
    .mocked(getAuthorizedResponse)
    .mock.calls.filter((call) => String(call[0]).includes('pve.example'));

it('suggests, dismisses, undoes and accepts through the API with a session only', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-suggest-'));
  const path = join(dir, 'db.sqlite');
  const db = createDatabase(path);
  const { auth, cookie } = createTestSession();
  const headers = { origin: 'http://localhost:5173', cookie };
  const app = createApp(db.db, 5173, auth, createVault(path));
  const send = (method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url, headers, payload });
  try {
    const connection = (
      await send('POST', '/api/connections', {
        type: 'proxmox',
        name: 'Lab',
        url: 'https://pve.example:8006',
        tokenId: 'user@pve!homora',
        secret: 's',
        allowPrivate: true,
      })
    ).json();
    const make = async (name: string, url: string) =>
      (await send('POST', '/api/services', { name, url, category: 'Home' })).json().id as number;
    const dns = await make('Pi-hole', 'http://10.0.0.7/');
    const nas = await make('NAS', 'http://10.0.0.9:5000/');
    const orphan = await make('Orphan', 'http://10.9.9.9/');
    const byName = await make('dns', 'http://10.8.8.8/');
    const published = (
      await send('POST', '/api/services', {
        name: 'App',
        url: 'https://1.2.3.4/',
        category: 'Home',
        allowPrivate: false,
        links: [{ name: 'LAN', url: 'http://10.0.0.7:8080/' }],
      })
    ).json().id as number;

    mockProxmox(true);
    expect((await app.inject({ method: 'GET', url: '/api/host-suggestions' })).statusCode).toBe(
      401,
    );
    expect(proxmoxCalls()).toHaveLength(0);
    const first = (await send('GET', '/api/host-suggestions')).json();
    const forCard = (id: number) =>
      first.suggestions.find((item: { serviceId: number }) => item.serviceId === id);
    expect(forCard(dns).candidates[0]).toMatchObject({ strength: 'medium', host: { vmid: 101 } });
    expect(forCard(nas).candidates[0]).toMatchObject({ strength: 'strong', host: { vmid: 100 } });
    // A public primary URL does not match; the private address on a link does, and says which link.
    expect(forCard(published).candidates[0]).toMatchObject({
      strength: 'medium',
      host: { vmid: 101 },
      evidence: [
        { kind: 'config-address', address: '10.0.0.7', origin: { kind: 'link', label: 'LAN' } },
      ],
    });
    // A card named like a guest, or with no matching address, only offers manual linking.
    expect(forCard(orphan).candidates).toEqual([]);
    expect(forCard(byName).candidates).toEqual([]);

    // Without guest-agent access (read-only token) the strong case degrades to medium.
    await send('PUT', `/api/connections/${connection.id}`, { name: 'Lab 2' });
    mockProxmox(false);
    const degraded = (await send('GET', '/api/host-suggestions?x=1')).json();
    expect(
      degraded.suggestions.find((item: { serviceId: number }) => item.serviceId === nas)
        .candidates[0].strength,
    ).toBe('medium');

    const host = { connectionId: connection.id, node: 'pve1', vmid: 101, type: 'lxc' };
    const dismissal = (dismissed: boolean) =>
      send('PUT', `/api/services/${dns}/host-suggestion-dismissal`, { host, dismissed });
    expect((await dismissal(true)).statusCode).toBe(200);
    const after = (await send('GET', '/api/host-suggestions')).json();
    expect(
      after.suggestions.find((item: { serviceId: number }) => item.serviceId === dns).candidates,
    ).toEqual([]);
    expect((await dismissal(false)).statusCode).toBe(200);
    expect(
      (await send('GET', '/api/host-suggestions'))
        .json()
        .suggestions.find((item: { serviceId: number }) => item.serviceId === dns).candidates,
    ).toHaveLength(1);
    expect(
      (await send('PUT', '/api/services/999/host-suggestion-dismissal', { host, dismissed: true }))
        .statusCode,
    ).toBe(404);
    expect(
      (
        await send('PUT', `/api/services/${dns}/host-suggestion-dismissal`, {
          host,
          dismissed: 'yes',
        })
      ).statusCode,
    ).toBe(400);

    // A card marked as not running on a guest has nothing to suggest, and leaves the list.
    expect(
      (await send('PUT', `/api/services/${nas}/host`, { host: null, external: true })).statusCode,
    ).toBe(200);
    const external = (await send('GET', '/api/host-suggestions')).json();
    expect(external.suggestions.some((item: { serviceId: number }) => item.serviceId === nas)).toBe(
      false,
    );
    expect(
      (await send('PUT', `/api/services/${nas}/host`, { host: null, external: false })).statusCode,
    ).toBe(200);
    expect(
      (await send('GET', '/api/host-suggestions'))
        .json()
        .suggestions.some((item: { serviceId: number }) => item.serviceId === nas),
    ).toBe(true);

    // Accepting writes only Homora's link; a linked card is no longer suggested.
    expect((await send('PUT', `/api/services/${dns}/host`, { host })).statusCode).toBe(200);
    expect(
      (await send('GET', '/api/host-suggestions'))
        .json()
        .suggestions.some((item: { serviceId: number }) => item.serviceId === dns),
    ).toBe(false);
    // Only GET calls reached Proxmox.
    expect(proxmoxCalls().length).toBeGreaterThan(0);
    for (const call of proxmoxCalls())
      expect(JSON.stringify(call[2] ?? {})).not.toMatch(/"method":"(POST|PUT|DELETE)"/);
  } finally {
    await app.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

const text = (value: unknown) => (value as { content: { text: string }[] }).content[0].text;

it('lets an agent propose a link only with scopes and server-computed evidence, then audits it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-suggest-mcp-'));
  const path = join(dir, 'db.sqlite');
  const db = createDatabase(path);
  const sqlite = getSqliteHandle(db.db);
  const vault = createVault(path);
  const connections = createIntegrationConnections(db.db, vault);
  const connection = await connections.createConnection({
    type: 'proxmox',
    name: 'Lab',
    url: 'https://pve.example:8006',
    tokenId: 'user@pve!homora',
    secret: 's',
    allowPrivate: true,
  });
  const configuration = createServiceConfiguration(sqlite);
  const card = configuration.createService({
    name: 'Pi-hole',
    url: 'http://10.0.0.7/',
    category: 'Home',
  });
  const other = configuration.createService({
    name: 'Other',
    url: 'http://10.1.1.1/',
    category: 'Home',
  });
  const proposals = createProposalService(sqlite, configuration);
  mockProxmox(true);
  const connect = async (scopes: string[]) => {
    const identity = proposals.issue('agent-' + scopes.join('-'), scopes as never);
    const server = createMcp(sqlite, { token: identity.token, connections });
    const client = new Client({ name: 'test', version: '1.0.0' });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(b), client.connect(a)]);
    return client;
  };
  try {
    const readOnly = await connect(['hosts:read']);
    const listed = JSON.parse(
      text(await readOnly.callTool({ name: 'list_host_suggestions', arguments: {} })),
    );
    expect(listed.suggestions).toHaveLength(1);
    expect(listed.suggestions[0].candidates[0].evidence[0]).toContain('10.0.0.7');
    expect(listed.suggestions[0].candidates[0].evidence[0]).toContain('primary URL');
    const input = {
      serviceId: card.id,
      connectionId: connection.id,
      node: 'pve1',
      vmid: 101,
      type: 'lxc',
    };
    // The read scope cannot propose; a scope-less agent cannot even read.
    expect((await readOnly.callTool({ name: 'propose_host_link', arguments: input })).isError).toBe(
      true,
    );
    const none = await connect(['services:read']);
    expect((await none.callTool({ name: 'list_host_suggestions', arguments: {} })).isError).toBe(
      true,
    );

    const proposer = await connect(['hosts:propose']);
    // No independent evidence for this card/guest pair: refused, nothing stored.
    expect(
      (
        await proposer.callTool({
          name: 'propose_host_link',
          arguments: { ...input, serviceId: other.id },
        })
      ).isError,
    ).toBe(true);
    expect(
      (
        await proposer.callTool({
          name: 'propose_host_link',
          arguments: { ...input, vmid: 100, type: 'qemu' },
        })
      ).isError,
    ).toBe(true);
    const created = await proposer.callTool({ name: 'propose_host_link', arguments: input });
    expect(created.isError, text(created)).not.toBe(true);
    const proposal = JSON.parse(text(created));
    expect(proposal.diff.change).toMatchObject({
      kind: 'host-link',
      change: { op: 'link', serviceId: card.id, strength: 'medium' },
    });
    expect(proposal.diff.change.change.evidence[0]).toContain('10.0.0.7');
    // Nothing is applied before a human decides, and the proposal is audited.
    expect(configuration.listHosts().size).toBe(0);
    expect(
      sqlite
        .prepare("SELECT result FROM audit_events WHERE action='proposal' AND proposal_id=?")
        .get(proposal.id),
    ).toEqual({ result: 'created' });
    proposals.decide(proposal.id, true, 'human');
    expect(configuration.listHosts().get(card.id)).toEqual({
      connectionId: connection.id,
      node: 'pve1',
      vmid: 101,
      type: 'lxc',
    });
    expect(
      sqlite
        .prepare("SELECT result FROM audit_events WHERE action='review' AND proposal_id=?")
        .get(proposal.id),
    ).toBeTruthy();
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
