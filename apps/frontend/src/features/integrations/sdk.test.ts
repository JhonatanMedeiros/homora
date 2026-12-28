import { expect, it } from 'vitest';
import { renderManifestDisplay } from '@homora/integrations/frontend';
import { createPresentationCatalog } from '@homora/integrations/frontend/catalog';
import { jellyfinManifest, uptimeKumaManifest } from '@homora/integrations';
import { formatNumber, setLocale } from '@/i18n';
import { formatBytes } from '@/lib/data-units';

const format = { number: formatNumber, bytes: formatBytes };

const translate = (_key: string | undefined, fallback: string, params?: Record<string, string>) =>
  fallback.replaceAll(/\{(\w+)\}/g, (_, key: string) => params?.[key] ?? '');

it('provides built-in widget presentations and placeholders without host registrations', () => {
  const catalog = createPresentationCatalog((key) => key, format);
  expect(catalog.get('proxmox')?.stats({ unavailable: true })).toEqual([
    { field: 'notice', label: 'stat.node', value: 'stat.nodeUnavailable' },
  ]);
  expect(
    catalog.get('coolify')?.stats({ total: 1, running: 1, degraded: 0, stopped: 0, unknown: 0 }),
  ).toEqual([
    { field: 'total', label: 'resources.stat.total', value: '1' },
    { field: 'running', label: 'resources.stat.running', value: '1' },
  ]);
  expect(catalog.get('__proto__')).toBeUndefined();
  expect(catalog.placeholderCount('jellyfin')).toBe(2);
  expect(catalog.placeholderCount('proxmox')).toBe(5);
});

it("writes a presentation's numbers the way the language on screen does", () => {
  setLocale('pt-BR');
  const catalog = createPresentationCatalog((key) => key, format);
  const openwrt = catalog.get('openwrt')?.stats({
    version: null,
    uptimeSeconds: null,
    wirelessInterfaces: 0,
    interfaces: [{ name: 'wan', device: null, up: true, rxBytes: 464_500_000_000, txBytes: 0 }],
    notRead: [],
  });
  // No-break spaces: a narrow screen must not end a line between a number and its unit.
  expect(openwrt).toContainEqual({
    field: 'interfaces',
    label: 'wan · openwrt.receivedSent',
    value: '464,5\u00A0GB / 0\u00A0B',
  });
  const pihole = catalog
    .get('pi-hole')
    ?.stats({ queries: 10, blocked: 2, percent: 34.5, domains: 3, blocking: 'enabled' });
  expect(pihole).toContainEqual({ field: 'percent', label: 'pihole.percent', value: '34,5%' });
  setLocale('en');
});

it('renders manifest data with injected translation and rejects malformed data', () => {
  expect(
    renderManifestDisplay(jellyfinManifest.display, { name: 'Home', version: '1' }, translate),
  ).toEqual({
    summary: 'Server: Home · Version: 1',
    stats: [
      { field: 'server', label: 'Server', value: 'Home' },
      { field: 'version', label: 'Version', value: '1' },
    ],
  });
  expect(renderManifestDisplay(jellyfinManifest.display, { name: 1 }, translate)).toBeNull();
  expect(renderManifestDisplay(jellyfinManifest.display, [], translate)).toBeNull();
  expect(
    renderManifestDisplay(
      jellyfinManifest.display,
      { name: 'x'.repeat(1025), version: '1' },
      translate,
    ),
  ).toBeNull();
});

it('omits zero-valued optional metrics', () => {
  const result = renderManifestDisplay(
    uptimeKumaManifest.display,
    { up: 1, down: 0, pending: 0, maintenance: 0, unknown: 0 },
    translate,
  );
  expect(result?.stats).toEqual([
    { field: 'up', label: 'Up', value: '1' },
    { field: 'down', label: 'Down', value: '0' },
  ]);
});

it('renders the existing widget data for every built-in integration', async () => {
  const { integrationDefinitions } = await import('@homora/integrations');
  const { widgetStats } = await import('./connections/connection-model');
  const data: Record<string, unknown> = {
    jellyfin: { name: 'Server', version: '10.10.3' },
    'home-assistant': { entityId: 'sensor.temperature', state: '21.5', lastUpdated: '2026-01-01' },
    'uptime-kuma': { up: 1, down: 1, pending: 1, maintenance: 1, unknown: 1 },
    'adguard-home': { running: true, protectionEnabled: true, version: 'v0.107.52' },
    'speedtest-tracker': { download: '98.77 Mbps', upload: '18.77 Mbps', ping: 12.345 },
    portainer: { environments: 3, up: 2, down: 1 },
    netbird: { peers: 3, connected: 2 },
    tailscale: { devices: 3, online: 2, updates: 1 },
    cloudflare: { zones: 7, active: 7 },
    coolify: { total: 4, running: 1, degraded: 1, stopped: 1, unknown: 1 },
    proxmox: {
      vms: { running: 1, total: 2 },
      containers: { running: 2, total: 3 },
      cpu: 20,
      memory: 40,
    },
  };
  for (const [type, value] of Object.entries(data)) {
    expect(
      integrationDefinitions.some((definition) => definition.type === type),
      type,
    ).toBe(true);
    expect(widgetStats(type, value), type).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: expect.any(String), value: expect.any(String) }),
      ]),
    );
  }
});

it('maps site and rate limit connection failures to specific messages', async () => {
  const { reasonKey } = await import('./connections/connection-model');
  expect(reasonKey('site')).toBe('connections.reason.site');
  expect(reasonKey('rate-limited')).toBe('connections.reason.rate-limited');
});
