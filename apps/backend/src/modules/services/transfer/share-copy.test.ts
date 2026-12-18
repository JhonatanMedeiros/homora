import type { Service } from '@homora/shared';
import { describe, expect, it } from 'vitest';
import { buildConfigurationDocument, parseTransfer, renderConfiguration } from './index.js';
import { shareableCopy } from './share-copy.js';

const service = (patch: Partial<Service>): Service => ({
  id: 1,
  name: 'Wiki',
  url: 'https://wiki.example.test/page',
  category: 'Docs',
  description: '',
  icon: '',
  position: 0,
  allowPrivate: false,
  ...patch,
});

const SECRET_PARTS = ['INERT-USER', 'INERT-PASS', 'INERT-TOKEN', 'INERT-FRAGMENT', 'INERT-KEY'];
const cards = [
  service({
    id: 1,
    name: 'Wiki',
    url: 'https://INERT-USER:INERT-PASS@wiki.example.test/page?token=INERT-TOKEN#INERT-FRAGMENT',
    description: 'INERT-NOTE about the rack in INERT-ROOM',
    links: [
      {
        id: 1,
        url: 'https://wiki.example.test/admin?key=INERT-KEY',
        name: 'Admin',
        openTarget: null,
        type: null,
      },
    ],
  }),
  service({ id: 2, name: 'NAS', url: 'http://192.168.1.20:5000/', category: 'Docs' }),
];
const doc = () => buildConfigurationDocument([{ name: 'Docs' }], cards, {});
const share = (options: Parameters<typeof shareableCopy>[1]) => shareableCopy(doc(), options);
const none = {
  hideHosts: false,
  removeText: false,
  omit: [] as ('widgets' | 'css' | 'monitoring')[],
};

describe('reviewed copy to share', () => {
  it('always removes credentials, query and fragment, and lists the addresses that may stop working', () => {
    const { document, report } = share(none);
    const text = renderConfiguration(document, 'json');
    for (const part of SECRET_PARTS) expect(text).not.toContain(part);
    expect(
      parseTransfer(text).document.groups[0].services.find((item) => item.name === 'Wiki')?.url,
    ).toBe('https://wiki.example.test/page');
    expect(
      report.functionLost.map((item) => [item.name, item.field, item.linkName, item.changes]),
    ).toEqual([
      ['Wiki', 'address', null, ['credentials', 'query', 'fragment']],
      ['Wiki', 'link', 'Admin', ['query']],
    ]);
    expect(report.notDetected).toBe(true);
  });

  it('leaves the original document and the card list untouched', () => {
    const before = renderConfiguration(doc(), 'json');
    share({ hideHosts: true, removeText: true, omit: ['widgets', 'css', 'monitoring'] });
    expect(renderConfiguration(doc(), 'json')).toBe(before);
    expect(cards[0]!.url).toContain('INERT-TOKEN');
  });

  it('hides private hosts and ports only when asked', () => {
    expect(renderConfiguration(share(none).document, 'json')).toContain('192.168.1.20:5000');
    const hidden = share({ ...none, hideHosts: true });
    const text = renderConfiguration(hidden.document, 'json');
    expect(text).not.toContain('192.168.1.20');
    expect(text).toContain('wiki.example.test');
    expect(hidden.report.functionLost.some((item) => item.changes.includes('host'))).toBe(true);
  });

  it('hides local hosts of any scheme and of addresses without one, and counts them', () => {
    const addresses = [
      'postgres://INERT-USER:INERT-PASS@db.lan:5432/app',
      'redis://10.0.0.5',
      'tcp://nas:9000',
      'mysql://172.20.1.2:3306',
      'nas.lan:5000/status',
      '10.0.0.7:8080',
      'http://100.64.1.9:3000/',
      'https://vault.home.arpa/',
      'https://app.internal/',
      'https://box.localdomain/',
      'http://0.0.0.0:8000/',
      'https://wiki.example.test/page',
    ];
    const full = buildConfigurationDocument(
      [{ name: 'Docs' }],
      addresses.map((url, index) =>
        service({ id: index + 1, name: `S${index}`, url, position: index }),
      ),
      {},
    );
    const { document, report } = shareableCopy(full, { ...none, hideHosts: true });
    const text = renderConfiguration(document, 'json');
    for (const part of [
      'INERT-',
      'db.lan',
      '10.0.0',
      '172.20',
      'nas',
      '100.64',
      'home.arpa',
      'app.internal',
      'localdomain',
      '0.0.0.0',
    ])
      expect(text).not.toContain(part);
    expect(text).toContain('wiki.example.test');
    expect(report.changed.host).toBe(11);
    expect(text).toContain('redis://local-host.invalid');
    expect(text).toContain('"local-host.invalid/status"');
  });

  it('hides a local host written without scheme or port, but leaves icon names alone', () => {
    const full = buildConfigurationDocument(
      [{ name: 'Docs' }],
      [
        service({ id: 1, name: 'A', url: 'nas.lan/status', icon: 'logo.local' }),
        service({ id: 2, name: 'B', url: '10.0.0.7', position: 1 }),
        service({ id: 3, name: 'C', url: 'wiki.example.test', position: 2 }),
      ],
      {},
    );
    const { document, report } = shareableCopy(full, { ...none, hideHosts: true });
    const text = renderConfiguration(document, 'json');
    expect(text).not.toMatch(/nas\.lan|10\.0\.0\.7/);
    expect(text).toContain('logo.local');
    expect(text).toContain('wiki.example.test');
    expect(report.changed.host).toBe(2);
  });

  it('removes free text on request and says how many fields it touched', () => {
    const kept = renderConfiguration(share(none).document, 'json');
    expect(kept).toContain('INERT-NOTE');
    const removed = share({ ...none, removeText: true });
    expect(renderConfiguration(removed.document, 'json')).not.toContain('INERT-NOTE');
    expect(removed.report.removed.descriptions).toBe(1);
  });

  it('never carries runbooks or the inventory, and omits the sections that were not selected', () => {
    const full = buildConfigurationDocument([{ name: 'Docs' }], cards, {
      runbooks: [
        { id: 'r', title: 'INERT-RUNBOOK', body: 'x', archived: false, monitors: [] },
      ] as never,
      inventory: { assets: [] } as never,
      customCss: { enabled: true, css: '.a{background:url(http://10.0.0.1/INERT-CSS)}' },
      heartbeats: [{ name: 'INERT-HEARTBEAT' }] as never,
      widgets: [
        {
          page: 'Home',
          type: 'clock',
          name: 'INERT-WIDGET',
          config: {},
          source: { type: 'x', name: 'INERT-CONN' },
        },
      ],
    });
    const everything = renderConfiguration(
      shareableCopy(full, { ...none, omit: [] }).document,
      'json',
    );
    expect(everything).not.toMatch(/INERT-RUNBOOK|"inventory"/);
    expect(everything).not.toContain('INERT-CONN');
    expect(everything).toContain('INERT-WIDGET');
    const stripped = renderConfiguration(
      shareableCopy(full, { ...none, omit: ['widgets', 'css', 'monitoring'] }).document,
      'json',
    );
    expect(stripped).not.toMatch(/INERT-WIDGET|INERT-CSS|INERT-HEARTBEAT/);
  });

  it('produces a file that imports normally', () => {
    const { document } = share({ ...none, hideHosts: true, removeText: true });
    const parsed = parseTransfer(renderConfiguration(document, 'yaml'));
    expect(parsed.issues).toEqual([]);
    expect(parsed.document.groups[0].services).toHaveLength(2);
  });
});
