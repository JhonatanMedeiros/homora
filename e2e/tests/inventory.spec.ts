import { createRequire } from 'node:module';
import type { Locator, Page } from '@playwright/test';
import { account, addService, createAccount, signIn } from '../support/actions.js';
import { docker, IMAGE, LABEL, type Instance } from '../support/docker.js';
import { expect, test } from '../support/fixtures.js';

// The decoder the interface itself ships, run in the page against the printed code.
const jsQr = createRequire(new URL('../../apps/frontend/package.json', import.meta.url)).resolve(
  'jsqr',
);

// A dozen dialogs in one journey: without their animations the suite stays inside its CI budget.
const still = { locale: 'en-US', reducedMotion: 'reduce' } as const;
test.use({ contextOptions: { reducedMotion: still.reducedMotion } });

/** Opens the dialog behind a button, fills its fields by label and saves it. */
async function dialog(
  page: Page,
  button: string,
  fill: (form: Locator) => Promise<void>,
  title = button,
) {
  await page.getByRole('button', { name: button, exact: true }).click();
  const form = page.getByRole('dialog', { name: title });
  await fill(form);
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(form).toBeHidden();
}

const type = (form: Locator, label: string, value: string) =>
  form.getByLabel(label, { exact: true }).fill(value);
/** The interface's select is a button that opens a list outside the form. */
async function choose(trigger: Locator, option: string) {
  await trigger.click();
  await trigger.page().getByRole('option', { name: option, exact: true }).click();
}
const pick = (form: Locator, label: string, option: string) =>
  choose(form.getByLabel(label, { exact: true }), option);

async function addItem(page: Page, name: string, category: string) {
  await page.goto('/inventory/assets/new');
  await page.getByLabel('Name', { exact: true }).fill(name);
  await choose(page.getByLabel('Category', { exact: true }), category);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
  return new URL(page.url()).pathname;
}

async function installPart(page: Page, part: string) {
  await dialog(page, 'Install a part', (form) => pick(form, 'Part', part));
}

/** A rack in an office, a NAS in it with two disks and a spare waiting. */
async function registerHardware(page: Page) {
  await page.goto('/inventory/locations');
  await dialog(page, 'Add location', (form) => type(form, 'Name', 'Office'));
  await page.goto('/inventory/racks');
  await dialog(page, 'Add rack', async (form) => {
    await type(form, 'Name', 'Office rack');
    await type(form, 'Height in units (U)', '12');
    await pick(form, 'Location', 'Office');
  });
  const spare = await addItem(page, 'Spare disk', 'Disk');
  const first = await addItem(page, 'Disk A', 'Disk');
  await addItem(page, 'Disk B', 'Disk');
  const nas = await addItem(page, 'Office NAS', 'NAS');
  await dialog(page, 'Place in rack', async (form) => {
    await pick(form, 'Rack', 'Office rack');
    await type(form, 'Lowest unit', '3');
    await type(form, 'Units occupied', '2');
  });
  await installPart(page, 'Disk A');
  await installPart(page, 'Disk B');
  return { nas, first, spare };
}

/** An address, a service and a probe on the NAS. */
async function connect(page: Page, homora: Instance, nas: string) {
  await page.goto('/inventory/network');
  await dialog(page, 'Add network', (form) => type(form, 'Name', 'Office LAN'));
  await dialog(
    page,
    'Add subnet to Office LAN',
    async (form) => {
      await type(form, 'Name', 'Servers');
      await type(form, 'Range (CIDR)', '192.0.2.0/24');
    },
    'Add subnet to Office LAN',
  );
  await page.goto('/services');
  await addService(page, { name: 'Files', url: 'https://files.homora.test', category: 'Lab' });
  const probe = await page.request.post('/api/probes', {
    headers: { origin: homora.url },
    data: { name: 'NAS ping', address: 'http://files.homora.test:445', checkType: 'tcp' },
  });
  expect(probe.ok()).toBe(true);
  await page.goto(nas);
  await dialog(page, 'Record address', async (form) => {
    await pick(form, 'Subnet', 'Office LAN · Servers (192.0.2.0/24)');
    await type(form, 'Address', '192.0.2.10');
  });
  await dialog(page, 'Link monitors', async (form) => {
    await pick(form, 'Availability indicator', 'Files (service)');
    await form.getByRole('checkbox', { name: 'NAS ping (probe)' }).check();
  });
}

async function priceAndDraw(page: Page, nas: string) {
  await page.goto('/inventory/energy');
  await dialog(page, 'Add rate', async (form) => {
    await pick(form, 'Currency', 'USD');
    await type(form, 'Price per kWh', '0.20');
  });
  await page.goto(nas);
  await dialog(page, 'Add consumption figures', async (form) => {
    await type(form, 'Typical watts', '30');
    await pick(form, 'Currency', 'USD');
  });
  await page.goto('/inventory/diagrams');
  await page.getByRole('button', { name: 'New diagram' }).click();
  const create = page.getByRole('dialog', { name: 'New diagram' });
  await type(create, 'Name', 'Office map');
  await create.getByRole('button', { name: 'Save', exact: true }).click();
  await choose(page.getByLabel('Add equipment…'), 'Office NAS');
  await choose(page.getByLabel('Add service or probe…'), 'Files');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved' }).first()).toBeVisible();
}

/** Reads the code on the label the way a camera would: from its pixels. */
async function scanLabel(page: Page) {
  await page.getByRole('link', { name: 'Print label' }).click();
  const code = page.getByRole('img', { name: 'QR code for Office NAS' });
  await expect(code).toBeVisible();
  await page.addScriptTag({ path: jsQr });
  return code.evaluate(async (svg) => {
    const copy = svg.cloneNode(true) as SVGElement;
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    copy.setAttribute('width', '400');
    copy.setAttribute('height', '400');
    const image = new Image();
    image.src = `data:image/svg+xml,${encodeURIComponent(copy.outerHTML)}`;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: 400, height: 400 });
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0, 400, 400);
    const { data } = context.getImageData(0, 0, 400, 400);
    const decode = (window as unknown as { jsQR: (...input: unknown[]) => { data: string } | null })
      .jsQR;
    return decode(data, 400, 400)?.data ?? '';
  });
}

async function replaceDisk(page: Page, nas: string) {
  await page.goto(nas);
  await dialog(
    page,
    'Replace Disk A',
    (form) => pick(form, 'Spare part', 'Spare disk'),
    'Replace Disk A',
  );
  await dialog(page, 'Record intervention', async (form) => {
    await type(form, 'Date of the intervention', '2026-01-15');
    await type(form, 'What was done', 'Swapped the failing disk');
    await type(form, 'Next review', '2030-01-15');
  });
}

/** Everything the journey connected, as the record pages show it. */
async function expectRelationships(page: Page, paths: { nas: string; first: string }) {
  await page.goto(paths.nas);
  const main = page.getByRole('main');
  await Promise.all(
    ['Office rack', 'Disk B', 'Spare disk', '192.0.2.10', 'NAS ping'].map((text) =>
      expect(main.getByText(text).first()).toBeVisible(),
    ),
  );
  await expect(main.getByRole('link', { name: 'Files' })).toBeVisible();
  await expect(main.getByText('Swapped the failing disk')).toBeVisible();
  await expect(main.getByText(/Next review: .*2030/u)).toBeVisible();
  await page.goto(paths.first);
  await expect(page.getByRole('main').getByText('Removed from')).toBeVisible();
  await page.goto('/inventory/diagrams');
  await page.getByRole('link', { name: 'Office map' }).click();
  await expect(page.getByRole('main').getByText('Elements')).toBeVisible();
  await expect(page.getByRole('main').getByText('Office NAS').first()).toBeVisible();
}

/** Takes the guide's backup in one instance and starts another from it. */
async function restoreInto(source: Instance, target: Instance) {
  await docker(
    'exec',
    source.name,
    'node',
    'scripts/backup.mjs',
    '/app/data/homora.sqlite',
    '/app/data/backup.sqlite',
  );
  await docker('stop', target.name);
  await docker(
    'run',
    '--rm',
    '--label',
    LABEL,
    '-v',
    `${source.name}:/from:ro`,
    '-v',
    `${target.name}:/app/data`,
    IMAGE,
    'sh',
    '-c',
    'cd /app/data && rm -f homora.sqlite homora.sqlite-wal homora.sqlite-shm && ' +
      'cp /from/backup.sqlite homora.sqlite && ' +
      // Keys exist only once something needed them, as the guide says.
      'for key in key session-secret; do ' +
      '[ ! -f /from/homora.sqlite.$key ] || cp -f /from/homora.sqlite.$key .; done',
  );
  await docker('start', target.name);
  await target.restart();
}

test('follows a NAS from the rack to a restored backup', async ({
  page,
  browser,
  homora,
  extraInstance,
}) => {
  // A long journey through a dozen screens and a second instance.
  test.setTimeout(120_000);
  // Starting a container can change host networking while Chromium is navigating.
  const restored = await extraInstance();
  await createAccount(page);
  const paths = await registerHardware(page);
  await connect(page, homora, paths.nas);
  await priceAndDraw(page, paths.nas);

  await page.goto(paths.nas);
  const scanned = await scanLabel(page);
  expect(scanned).toBe(`${homora.url}${paths.nas}`);
  const visitor = await browser.newContext(still);
  try {
    const phone = await visitor.newPage();
    await phone.goto(scanned);
    await expect(phone.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
    await expect(phone.getByText('Office NAS')).toBeHidden();
    await signIn(phone);
    await expect(phone.getByRole('heading', { name: 'Office NAS', level: 1 })).toBeVisible();
  } finally {
    await visitor.close();
  }

  await replaceDisk(page, paths.nas);
  await expectRelationships(page, paths);

  await restoreInto(homora, restored);
  const context = await browser.newContext({ ...still, baseURL: restored.url });
  try {
    const after = await context.newPage();
    await after.goto('/');
    await expect(after.getByLabel('Email')).toBeVisible();
    await after.getByLabel('Email').fill(account.email);
    await signIn(after);
    await expectRelationships(after, paths);
  } finally {
    await context.close();
  }
});
