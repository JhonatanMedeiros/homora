// Retakes docs/screenshots from a synthetic installation. Run it through run.sh, which gives it a
// container with no network; see docs/screenshots/README.md.
// Everything here happens in order on one installation, so awaiting inside loops is the point.
/* oxlint-disable no-await-in-loop */
import { chromium, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  ACCOUNT,
  INTEGRATIONS,
  call,
  mockExternalData,
  seedHistory,
  seedProposals,
  seedRecords,
} from './demo.ts';
import { seedNetwork } from './demo-network.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const OUT = join(ROOT, 'docs', 'screenshots');
// `localhost`, not the address: passkeys and the sign-in page only accept the name.
const BASE = 'http://localhost:5173';
const HOST = '192.168.10.10';
const filters = process.argv.slice(2);
const wanted = (name: string) =>
  filters.length === 0 || filters.some((filter) => name.includes(filter));
const failures: string[] = [];
const guide = readFileSync(join(ROOT, 'docs', 'user-guide', 'widget-gallery.md'), 'utf8');

function start(directory: string, command: string, args: string[]) {
  const child = spawn(command, args, {
    cwd: join(ROOT, directory),
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, HOMORA_DEV_MOCKS: 'true' },
  });
  process.on('exit', () => child.kill());
}

async function ready(url: string) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (
      await fetch(url).then(
        (response) => response.ok,
        () => false,
      )
    )
      return;
    await sleep(500);
  }
  throw new Error(`${url} did not answer.`);
}

/** No loading markers and a stable element count in three samples (the page never goes idle). */
async function settled(page: Page) {
  await page.waitForTimeout(600);
  await page
    .waitForFunction(
      () => {
        const loading = document.querySelector(
          '[aria-busy="true"], [data-slot="skeleton"], .animate-spin, .auth-loading',
        );
        const count = document.querySelectorAll('body *').length;
        const state = window as unknown as { counts?: number[] };
        state.counts = [...(state.counts ?? []), count].slice(-3);
        return !loading && state.counts.length === 3 && new Set(state.counts).size === 1;
      },
      null,
      { polling: 300, timeout: 8_000 },
    )
    .catch(() => {});
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

type Options = {
  theme?: 'light' | 'dark';
  width?: number;
  height?: number;
  phone?: boolean;
  anonymous?: boolean;
  storage?: Record<string, string>;
};

// oxlint-disable-next-line prefer-const -- assigned after the account exists
let session: Awaited<ReturnType<BrowserContext['storageState']>>;
const connectionTypes = new Map<number, string>();

async function open(browser: Browser, options: Options = {}) {
  const context = await browser.newContext({
    storageState: options.anonymous ? undefined : session,
    locale: 'en-US',
    colorScheme: options.theme ?? 'dark',
    viewport: options.phone
      ? { width: 390, height: 844 }
      : { width: options.width ?? 1440, height: options.height ?? 900 },
    deviceScaleFactor: options.phone ? 2 : 1,
    isMobile: options.phone,
    hasTouch: options.phone,
    reducedMotion: 'reduce',
  });
  context.setDefaultTimeout(10_000);
  const storage = { 'homora-theme': options.theme ?? 'dark', ...options.storage };
  await context.addInitScript((entries) => {
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
  }, storage);
  await mockExternalData(context, connectionTypes);
  return { context, page: await context.newPage() };
}

async function shot(
  browser: Browser,
  name: string,
  route: string,
  options: Options = {},
  act?: (page: Page) => Promise<unknown>,
) {
  if (!wanted(name)) return;
  const { context, page } = await open(browser, options);
  try {
    await page.goto(`${BASE}${route}`);
    await settled(page);
    if (act) {
      await act(page);
      await settled(page);
    }
    mkdirSync(join(OUT, name, '..'), { recursive: true });
    await page.screenshot({ path: join(OUT, `${name}.png`) });
    console.log(`ok   ${name}`);
  } catch (error) {
    failures.push(name);
    console.log(`FAIL ${name}: ${String(error).split('\n').slice(0, 4).join(' | ')}`);
    writeFileSync(
      join(ROOT, 'e2e', 'ui-check', 'output', `shot-fail-${name.replaceAll('/', '-')}.png`),
      await page.screenshot(),
    );
  } finally {
    await context.close();
  }
}

/** Cuts each widget out of its page. Only those the guide shows on their own are saved. */
async function cropWidgets(view: Page, widgets: { file: string; title: string }[]) {
  const tiles: Buffer[] = [];
  mkdirSync(join(OUT, 'widgets'), { recursive: true });
  for (const { file, title } of widgets) {
    try {
      const card = view
        .locator('h3', { hasText: new RegExp(`^${title}$`, 'u') })
        .first()
        .locator('..');
      const box = await card.boundingBox();
      if (!box) throw new Error('not on screen');
      const path = guide.includes(`widgets/${file}.png`)
        ? join(OUT, 'widgets', `${file}.png`)
        : undefined;
      tiles.push(await view.screenshot({ path, clip: box }));
      console.log(`ok   widgets/${file}`);
    } catch (error) {
      failures.push(`widgets/${file}`);
      console.log(`FAIL widgets/${file}: ${String(error).split('\n')[0]}`);
    }
  }
  return tiles;
}

const click = (
  page: Page,
  name: string | RegExp,
  role: 'button' | 'tab' | 'link' | 'radio' = 'button',
) =>
  page
    .getByRole(role, { name, exact: typeof name === 'string' })
    .first()
    .click();

mkdirSync(join(ROOT, 'e2e', 'ui-check', 'output'), { recursive: true });
start('apps/backend', process.execPath, ['--conditions=@homora/source', 'src/dev-server.ts']);
start('apps/frontend', process.execPath, ['run', 'vite', '--configLoader', 'native']);
await ready(`${BASE}/api/auth/status`);

const browser = await chromium.launch();
const setup = await browser.newContext();
const api = setup.request;
await call(api, BASE, 'POST', '/api/auth/setup', ACCOUNT);
await call(api, BASE, 'POST', '/api/auth/sign-in/email', {
  email: ACCOUNT.email,
  password: ACCOUNT.password,
  rememberMe: true,
});
session = await setup.storageState();

// One round of real checks against the mock services, then the past around it.
console.log('Waiting for the first checks…');
await sleep(75_000);
seedHistory(join(ROOT, 'data', 'homora-dev.sqlite'));
await seedProposals(api, BASE, HOST);

type Named = { id: number; name: string };
const services = await call<Named[]>(api, BASE, 'GET', '/api/services');
const serviceId = (name: string) => services.find((service) => service.name === name)!.id;
await call(api, BASE, 'PUT', '/api/public-status/admin', {
  enabled: true,
  title: 'Rivera Home Status',
  description: 'Live status of the services my family relies on.',
});
for (const name of ['Nextcloud', 'Vaultwarden', 'Immich', 'Home Assistant', 'Jellyfin'])
  if (services.some((service) => service.name === name))
    await call(api, BASE, 'PUT', `/api/services/${serviceId(name)}/public`, { isPublic: true });

const jellyfin = serviceId('Jellyfin');
// Hiding the first-steps checklist is saved for the account, so no later screen shows it.
{
  const { context, page } = await open(browser);
  await page.goto(BASE);
  await click(page, /^Hide/u);
  await settled(page);
  await context.close();
}
await shot(browser, 'dashboard-dark', '/');
await shot(browser, 'summary-customize', '/', { theme: 'light' }, (page) =>
  click(page, 'Customize'),
);
await shot(browser, 'mobile-dashboard', '/', { phone: true });
await shot(browser, 'dashboard-light', '/services', { theme: 'light' });
await shot(browser, 'dashboard-cards', '/services', { storage: { 'homora-density': 'cards' } });
await shot(browser, 'dashboard-drawer', '/services', { width: 1200 }, (page) =>
  click(page, /^(Details|Show details).*AdGuard Home|AdGuard Home.*details/iu),
);
await shot(browser, 'command-palette', '/services', {}, async (page) => {
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog').getByRole('combobox').fill('status:down');
});
await shot(browser, 'maintenance', '/maintenance');
await shot(browser, 'service-detail', `/services/${jellyfin}`);
const edit = `/manage/services/${jellyfin}/edit`;
await shot(browser, 'service-form', edit);
await shot(browser, 'service-form-monitoring', edit, {}, (page) =>
  click(page, /^Monitoring/u, 'tab'),
);
await shot(browser, 'service-form-connections', edit, {}, (page) =>
  click(page, /^Connections/u, 'tab'),
);
await shot(browser, 'organize-mode', '/services', {}, (page) => click(page, 'Organize'));
await shot(browser, 'host-view', '/services', {}, (page) => click(page, 'Host', 'radio'));
await shot(browser, 'host-map', '/services', {}, (page) => click(page, 'Map', 'radio'));
await shot(browser, 'host-map-problem', '/services', {}, async (page) => {
  await click(page, 'Map', 'radio');
  await click(page, /^Problems/u, 'radio');
  await page.getByText('AdGuard Home', { exact: true }).first().click();
});
await shot(browser, 'agents', '/manage/agents');
await shot(browser, 'proposal-review', '/manage/agents', {}, (page) =>
  page
    .getByText(/Change .Jellyfin./u)
    .first()
    .click(),
);
await shot(browser, 'proposal-review-mobile', '/manage/agents', { phone: true });
await shot(browser, 'account', '/account');
await shot(browser, 'login', '/', { anonymous: true });
await shot(browser, 'public-status', '/status', { anonymous: true, height: 1000 });
await shot(browser, 'settings-appearance', '/manage/settings/visual');
await shot(browser, 'settings-home', '/manage/settings/pages');
await shot(browser, 'settings-alerts', '/manage/settings/alerts');
await shot(browser, 'settings-backup', '/manage/settings/backup');
await shot(browser, 'tv-picker', '/tv');
const operations = (page: Page) =>
  page
    .getByRole('button', { name: /^Overview/u })
    .first()
    .click();
await shot(browser, 'tv-services', '/tv', {}, async (page) => {
  await operations(page);
  await page.waitForTimeout(1000);
  await page.keyboard.press('ArrowRight');
  // The controls fade out after a few seconds without input; nothing in the DOM says when.
  await page.waitForTimeout(8_000);
});
await shot(browser, 'tv-privacy', '/tv', {}, async (page) => {
  await operations(page);
  await page.keyboard.press('ArrowRight');
  await page.mouse.move(700, 450);
  await click(page, /settings/iu);
  await click(page, 'Privacy', 'tab');
});
const tools = { height: 900, width: 1280 };
await shot(browser, 'tools/catalog', '/tools', tools);

// The integrations page is taken before the demo connections of the gallery crowd it, and without
// the ones the development seed makes to fail or to answer nothing.
for (const { id, name } of await call<Named[]>(api, BASE, 'GET', '/api/connections'))
  if (/empty|error/u.test(name)) await call(api, BASE, 'DELETE', `/api/connections/${id}`);
await shot(browser, 'integrations', '/manage/integrations');

// Seeded this late so that the screens above do not change with it.
await seedRecords(api, BASE);
await shot(browser, 'inventory', '/inventory');
await shot(browser, 'inventory-rack', '/inventory/racks', {}, (page) =>
  page
    .getByRole('link', { name: /Closet rack/u })
    .first()
    .click(),
);
await shot(browser, 'heartbeats', '/manage/heartbeats');
await shot(browser, 'alert-center', '/manage/alerts');
await shot(browser, 'knowledge', '/manage/knowledge');
await shot(browser, 'theme-studio', '/manage/settings/visual', {}, (page) =>
  click(page, 'Open Theme Studio'),
);

/* The Network screens. Their sources go away again: the widget gallery has connections of its own. */
if (wanted('network')) {
  await shot(browser, 'network-guide', '/network', { height: 900 }, async (page) => {
    await page
      .getByRole('navigation', { name: 'Guide steps' })
      .getByRole('button', { name: /^Equipment/u })
      .click();
    await click(page, 'Omada', 'radio');
  });
  await call(api, BASE, 'PUT', '/api/inventory/network-guide', { dismissed: true });
  const database = join(ROOT, 'data', 'homora-dev.sqlite');
  const network = await seedNetwork(api, BASE, HOST, database);
  seedHistory(database, network.probeId);
  await shot(browser, 'network-overview', '/network', { height: 1300 });
  for (const section of ['devices', 'traffic', 'wifi'])
    await shot(browser, `network-${section}`, `/network/${section}`, { height: 1000 });
  await shot(browser, 'network-topology', '/network/topology', { height: 1340 }, (page) =>
    click(page, 'Collapse AP Living room'),
  );
  await shot(browser, 'network-events', '/network/events', { height: 1000 }, (page) =>
    page.getByText('Presence', { exact: true }).first().click(),
  );
  await shot(browser, 'network-house', '/network/house', { width: 1200, height: 1160 });
  await network.remove();
}

/* Widget gallery: one page per kind, each widget cropped from a tall capture of its page. */
if (wanted('widgets')) {
  for (const [type, { name, fields }] of Object.entries(INTEGRATIONS)) {
    try {
      const created = await call<{ id: number }>(api, BASE, 'POST', '/api/connections', {
        type,
        name,
        url: `https://${type}.home.example`,
        ...fields,
      });
      connectionTypes.set(created.id, type);
    } catch (error) {
      failures.push(`connection ${type}`);
      console.log(`FAIL connection ${type}: ${String(error).slice(0, 300)}`);
    }
  }
  const connections = await call<{ id: number; type: string; name: string }[]>(
    api,
    BASE,
    'GET',
    '/api/connections',
  );
  const connectionOf = (type: string) => connections.find((item) => item.type === type)?.id;

  connectionTypes.set(connectionOf('coolify')!, 'coolify');

  type Widget = [file: string, type: string, config: unknown, connection?: number, title?: string];
  const integrationWidgets: Widget[] = [
    ...Object.entries(INTEGRATIONS).map(([type, { name }]): Widget => [
      type === 'home-assistant'
        ? 'living-room-temperature'
        : type === 'omada'
          ? 'tp-link-omada'
          : type,
      type,
      {},
      connectionOf(type),
      name,
    ]),
    ['proxmox', 'proxmox', {}, connectionOf('proxmox'), 'Proxmox'],
    ['coolify', 'coolify', {}, connectionOf('coolify'), 'Coolify'],
    ['uptime-kuma', 'uptime-kuma', {}, connectionOf('uptime-kuma'), 'Uptime Kuma'],
  ];
  const listWidgets: Widget[] = [
    [
      'uptime-kuma-monitors',
      'uptime-kuma-monitors',
      { group: '', limit: 10 },
      connectionOf('uptime-kuma'),
      'Uptime Kuma monitors',
    ],
    [
      'coolify-resources',
      'coolify-resources',
      { type: 'all', state: 'all', limit: 10 },
      connectionOf('coolify'),
      'Coolify resources',
    ],
  ];
  const local: Widget[] = [
    [
      'news-feed',
      'rss-feed',
      {
        feedUrl: 'https://blog.home.example/feed.xml',
        title: 'Homelab blog',
        limit: 5,
        allowPrivateNetwork: false,
      },
      undefined,
      'News feed',
    ],
    [
      'calendar',
      'calendar',
      { weekStart: 'auto', timeZone: 'America/Sao_Paulo' },
      undefined,
      'Calendar',
    ],
    [
      'weather',
      'weather',
      {
        provider: 'open-meteo',
        unit: 'metric',
        latitude: -23.55,
        longitude: -46.63,
        locationName: 'São Paulo',
      },
      undefined,
      'Weather',
    ],
    [
      'domains',
      'domain-expiry',
      { title: 'Domains', domains: ['example.com', 'example.org'], warnDays: 30 },
      undefined,
      'Domains',
    ],
    [
      'runbook',
      'note',
      {
        text: '**Backups** run every night at 02:00.\n\n- Restore guide: wiki\n- UPS test: first Sunday',
      },
      undefined,
      'Runbook',
    ],
    [
      'countdown',
      'countdown',
      {
        eventName: 'Server room migration',
        localDateTime: '2027-02-20T09:00',
        timeZone: 'America/Sao_Paulo',
        pastBehavior: 'keep',
      },
      undefined,
      'Countdown',
    ],
    [
      'public-ip',
      'public-ip',
      { provider: 'ipify', addressFamily: 'ipv4', optIn: true, maskByDefault: false },
      undefined,
      'Public IP',
    ],
    [
      'quick-links',
      'quick-links',
      {
        title: 'Bookmarks',
        links: ['Router admin', 'Proxmox', 'Wiki', 'Grafana'].map((label) => ({
          label,
          url: `https://${label.split(' ')[0]!.toLowerCase()}.home.example`,
        })),
      },
      undefined,
      'Quick links',
    ],
    [
      'clock',
      'clock',
      { hourFormat: '24h', timeZone: 'America/Sao_Paulo', seconds: false, date: true },
      undefined,
      'Clock',
    ],
  ];
  const targets = await call<{ target: string; name: string }[]>(
    api,
    BASE,
    'GET',
    '/api/widget-sources/monitoring/serviceTargets',
  );
  const grafana = targets.find(({ name }) => name === 'Grafana')?.target ?? null;
  const monitoring: Widget[] = [
    [
      'recent-incidents',
      'recent-incidents',
      { periodDays: 7, limit: 5, groups: [], pages: [], minimumMinutes: 0 },
      undefined,
      'Recent incidents',
    ],
    [
      'problems',
      'current-problems',
      { limit: 5, pages: [], groups: [], includeDegraded: true },
      undefined,
      'Problems',
    ],
    ['latency', 'latency-history', { target: grafana, range: '24h' }, undefined, 'Latency'],
    [
      'homelab-summary',
      'homelab-summary',
      { showUnmeasured: true, groups: [], pages: [] },
      undefined,
      'Homelab summary',
    ],
    [
      'certificates',
      'certificate-expiry',
      { threshold: 30, pages: [], groups: [] },
      undefined,
      'Certificates',
    ],
    [
      'availability',
      'availability',
      { target: 'Nextcloud', range: '7d' },
      undefined,
      'Availability',
    ],
    [
      'maintenance',
      'maintenance-schedule',
      { days: 7, limit: 5, pages: [], groups: [] },
      undefined,
      'Maintenance',
    ],
  ];

  const groups: [gallery: string | null, page: string, widgets: Widget[]][] = [
    ['widgets-gallery-integrations', 'Services', integrationWidgets],
    [null, 'Lists', listWidgets],
    ['widgets-gallery-local', 'Local', local],
    ['widgets-gallery-monitoring', 'Monitoring', monitoring],
  ];
  for (const [gallery, pageName, widgets] of groups) {
    await call(api, BASE, 'POST', '/api/pages', { name: pageName });
    const pages = await call<Named[]>(api, BASE, 'GET', '/api/pages');
    const demoPage = pages.find((item) => item.name === pageName)!;
    const added: { file: string; title: string }[] = [];
    for (const [file, type, config, connectionId, title] of widgets) {
      try {
        await call(api, BASE, 'POST', '/api/page-widgets', {
          pageId: demoPage.id,
          type,
          name: title,
          config,
          connectionId: connectionId ?? null,
        });
        added.push({ file, title: title! });
      } catch (error) {
        failures.push(`widget ${file}`);
        console.log(`FAIL widget ${file}: ${String(error).slice(0, 300)}`);
      }
    }
    const tall = await browser.newContext({
      storageState: session,
      viewport: { width: 1440, height: 2600 },
      deviceScaleFactor: 2,
      colorScheme: 'dark',
      locale: 'en-US',
      reducedMotion: 'reduce',
    });
    await mockExternalData(tall, connectionTypes);
    // The page to show and an open widget panel are browser preferences.
    await tall.addInitScript((id) => {
      localStorage.setItem('homora-page', id);
      localStorage.setItem('homora-widgets-open', 'on');
      localStorage.setItem('homora-widget-rail', 'off');
    }, String(demoPage.id));
    const view = await tall.newPage();
    await view.goto(`${BASE}/services`);
    await settled(view);
    await view.waitForTimeout(1500);
    const tiles = await cropWidgets(view, added);
    await view.screenshot({
      path: join(ROOT, 'e2e', 'ui-check', 'output', `page-${pageName}.png`),
    });
    await tall.close();
    if (!gallery) continue;
    const sheet = await browser.newPage({
      viewport: { width: 1011, height: 100 },
      deviceScaleFactor: 1.5,
    });
    const images = tiles.map(
      (tile) => `<img src="data:image/png;base64,${tile.toString('base64')}">`,
    );
    await sheet.setContent(
      `<!doctype html><style>body{margin:0;background:#0f0d0c}main{padding:12px;columns:4;column-gap:12px}img{width:100%;display:block;margin-bottom:12px;break-inside:avoid}</style><main>${images.join('')}</main>`,
    );
    await sheet.screenshot({ path: join(OUT, `${gallery}.png`), fullPage: true });
    await sheet.close();
    console.log(`ok   ${gallery}`);
  }
}

// The social preview of the documentation site: the brand beside the current Home.
if (wanted('og')) {
  const data = (path: string, type: string) =>
    `data:${type};base64,${readFileSync(join(ROOT, path)).toString('base64')}`;
  const font = data(
    'node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2',
    'font/woff2',
  );
  const card = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await card.setContent(`<!doctype html><style>
    @font-face { font-family: Geist; src: url(${font}) }
    body { margin: 0; width: 1200px; height: 630px; overflow: hidden; position: relative;
      font-family: Geist; color: #f2efe9;
      background: radial-gradient(circle at 0 0, #4a3620, #171412 45%) }
    .brand { position: absolute; left: 72px; top: 72px; display: flex; gap: 16px; align-items: center;
      font-size: 28px; font-weight: 700; letter-spacing: 3px; color: #f0a63a }
    .brand img { width: 44px }
    h1 { position: absolute; left: 72px; top: 130px; width: 500px; margin: 0; font-size: 66px; line-height: 1.12 }
    p { position: absolute; left: 72px; top: 300px; width: 440px; font-size: 26px; line-height: 1.5; color: #b8b0a6 }
    .shot { position: absolute; left: 600px; top: 96px; width: 830px; border: 1px solid #3a332d; border-radius: 16px }
  </style>
  <div class="brand"><img src="${data('docs/public/logo-dark.svg', 'image/svg+xml')}">HOMORA</div>
  <h1>A home for your homelab.</h1>
  <p>Organize your services and see their health.</p>
  <img class="shot" src="${data('docs/screenshots/dashboard-dark.png', 'image/png')}">`);
  await card.evaluate(async () => {
    await document.fonts.ready;
  });
  await card.screenshot({ path: join(ROOT, 'docs', 'public', 'og.png') });
  await card.close();
  console.log('ok   og');
}

await browser.close();
console.log(failures.length > 0 ? `Failed: ${failures.join(', ')}` : 'All captured.');
process.exit(failures.length > 0 ? 1 : 0);
