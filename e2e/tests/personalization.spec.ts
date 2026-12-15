import type { Page } from '@playwright/test';
import { addService, createAccount, serviceInGroup } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';
import { solidPng } from '../support/images.js';

// Every instance here has no agent, no Proxmox connection and no weather widget.

const APPEARANCE = '/manage/settings/appearance';
const SERVICES = '/services';

/** What the document is painted with, read from the tokens every screen uses. */
const token = (page: Page, name: string) =>
  page.evaluate(
    (property) => getComputedStyle(document.documentElement).getPropertyValue(property).trim(),
    name,
  );

async function choose(page: Page, combobox: string, option: string) {
  await page.getByRole('combobox', { name: combobox }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

async function openStudio(page: Page) {
  await page.goto(APPEARANCE);
  await page.getByRole('button', { name: 'Open Theme Studio' }).click();
  const studio = page.getByRole('dialog', { name: 'Theme Studio' });
  await expect(studio.getByRole('combobox', { name: 'Surface tone' })).toBeVisible();
  return studio;
}

const cameraCard = (name: string) => ({
  name,
  url: `https://${name.toLowerCase()}.homora.test`,
  category: 'Home',
  icon: 'camera',
});

test('an administrator shapes the look, gives a page its own and recovers from a stylesheet', async ({
  page,
}) => {
  await createAccount(page);
  await page.goto('/manage');
  await addService(page, { name: 'Media', url: 'https://media.homora.test', category: 'Home' });
  await page.goto('/manage/settings/home');
  await page.getByRole('textbox', { name: 'Page name' }).fill('Lab');
  await page.getByRole('button', { name: 'Add page' }).click();
  await expect(page.getByRole('textbox', { name: 'Page name' })).toHaveValue('');
  await page.goto(APPEARANCE);
  const shipped = await token(page, '--background');

  let studio = await openStudio(page);
  await choose(page, 'Surface tone', 'Warm');
  await expect(studio.getByRole('status').filter({ hasText: 'Unsaved changes.' })).toBeVisible();
  // The draft only paints the preview.
  expect(await token(page, '--background')).toBe(shipped);
  await studio.getByRole('button', { name: 'Undo' }).click();
  await expect(studio.getByRole('status').filter({ hasText: 'No changes yet.' })).toBeVisible();
  await studio.getByRole('button', { name: 'Redo' }).click();
  await studio.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Discard changes' }).click();
  await expect(studio).toBeHidden();
  expect(await token(page, '--background')).toBe(shipped);

  studio = await openStudio(page);
  await choose(page, 'Surface tone', 'Warm');
  await studio.getByRole('button', { name: 'Save for every device' }).click();
  await expect(studio.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  await page.reload();
  await expect.poll(() => token(page, '--background')).not.toBe(shipped);
  const warm = await token(page, '--background');

  studio = await openStudio(page);
  await studio.getByRole('button', { name: 'Reset draft to default' }).click();
  await studio.getByRole('button', { name: 'Save for every device' }).click();
  await expect.poll(() => token(page, '--background')).toBe(shipped);

  await studio.getByRole('radio', { name: 'Themes' }).click();
  await studio.getByRole('button', { name: 'Apply Harbor' }).click();
  await expect(studio.getByRole('button', { name: 'Apply Harbor' })).toBeDisabled();
  const harbor = await token(page, '--primary');

  await studio.getByRole('radio', { name: 'Editor' }).click();
  await choose(page, 'What you are editing', 'Page: Lab');
  await choose(page, 'Surface tone', 'Moss');
  await studio.getByRole('button', { name: 'Save this page' }).click();
  await expect(studio.getByRole('status').filter({ hasText: 'Only this page' })).toBeVisible();
  await studio.getByRole('button', { name: 'Close', exact: true }).click();

  await page.goto(SERVICES);
  await expect(serviceInGroup(page, 'Home', 'Media')).toBeVisible();
  const first = await token(page, '--background');
  expect(first).not.toBe(warm);
  await page.keyboard.press('2');
  await expect.poll(() => token(page, '--background')).not.toBe(first);
  // The page keeps what it did not change from the theme in use.
  expect(await token(page, '--primary')).toBe(harbor);
  await page.keyboard.press('1');
  await expect.poll(() => token(page, '--background')).toBe(first);

  await page.goto(APPEARANCE);
  await page.getByRole('button', { name: /^Custom CSS/u }).click();
  await page
    .getByRole('textbox', { name: 'Stylesheet' })
    .fill('[data-homora="service-card"] { display: none; }');
  await page.getByRole('button', { name: 'Save CSS' }).click();
  await page.getByRole('switch', { name: 'Use custom CSS' }).click();
  await expect(page.getByRole('switch', { name: 'Use custom CSS' })).toBeChecked();
  await page.goto(SERVICES);
  await expect(page.getByRole('region', { name: /^Home\b/u })).toBeVisible();
  await expect(serviceInGroup(page, 'Home', 'Media')).toBeHidden();
  await page.goto(`${SERVICES}?safe=1`);
  await expect(page.getByText('Safe mode: custom CSS is not loaded in this tab.')).toBeVisible();
  await expect(serviceInGroup(page, 'Home', 'Media')).toBeVisible();
});

// One instance for both libraries: each test starts a container, and the suite has a time budget.
test('uploaded pictures and icons: a background rotates and a replaced icon changes every card', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-06-15T12:00:10Z') });
  await createAccount(page);

  await test.step('a scheduled background rotates by the clock and survives a reload', async () => {
    await page.goto(APPEARANCE);
    await page.getByRole('button', { name: 'Wallpapers and schedules' }).click();
    const dialog = page.getByRole('dialog', { name: 'Wallpapers and schedules' });
    const upload = dialog.getByLabel('Add picture', { exact: true });
    await upload.setInputFiles(solidPng('dawn.png', [110, 140, 180]));
    await expect(dialog.getByRole('textbox', { name: 'Name of picture 1' })).toBeVisible();
    await upload.setInputFiles(solidPng('dusk.png', [180, 120, 140]));
    await expect(dialog.getByRole('textbox', { name: 'Name of picture 2' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Add a schedule' }).click();
    await dialog.getByRole('combobox', { name: 'Condition of rule 1' }).click();
    await page.getByRole('option', { name: 'Always' }).click();
    await dialog.getByRole('button', { name: 'Add picture to rotate' }).click();
    await dialog.getByRole('spinbutton', { name: /Change every/u }).fill('5');
    const save = dialog.getByRole('button', { name: 'Save wallpapers' });
    await save.click();
    // Saved: there is nothing left to save.
    await expect(save).toBeDisabled();
    await dialog.getByRole('button', { name: 'Close wallpapers' }).click();
    await expect(dialog).toBeHidden();

    await page.goto(SERVICES);
    const picture = () => token(page, '--page-background');
    await expect.poll(picture).toContain('url(');
    const before = await picture();
    await page.clock.fastForward('05:00');
    await expect.poll(picture).not.toBe(before);
    const after = await picture();
    expect(after).toContain('url(');
    await page.reload();
    await expect.poll(picture).toBe(after);
  });

  await test.step('shared icons change every card, and a large group stays usable', async () => {
    await page.goto(APPEARANCE);
    await page.getByRole('button', { name: 'Icon library' }).click();
    const library = page.getByRole('dialog', { name: 'Icon library' });
    await library
      .getByLabel('Upload icons', { exact: true })
      .setInputFiles(solidPng('camera.png', [30, 120, 200]));
    await library.getByRole('button', { name: 'Add 1' }).click();
    await expect(library.getByRole('button', { name: 'Remove camera' })).toBeVisible();

    await page.goto('/manage');
    await addService(page, cameraCard('Media'));
    await addService(page, cameraCard('Photos'));
    // A large group, written through the same API the form uses.
    await page.evaluate(() =>
      Promise.all(
        Array.from({ length: 40 }, async (_, index) => {
          const number = String(index + 1).padStart(2, '0');
          const response = await fetch('/api/services', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              name: `Node ${number}`,
              url: `https://node-${number}.homora.test`,
              category: 'Rack',
              description: '',
            }),
          });
          if (!response.ok) throw new Error(`Service ${number}: ${response.status}`);
        }),
      ),
    );

    await page.goto(SERVICES);
    // The picture sits beside the link, inside the card of the group's list.
    const images = ['Media', 'Photos'].map((name) =>
      page
        .getByRole('region', { name: /^Home\b/u })
        .getByRole('listitem')
        .filter({ has: page.getByRole('link', { name: new RegExp(`^${name}\\b`, 'u') }) })
        .locator('img'),
    );
    await expect(images[1]!).toHaveAttribute('src', /\/api\/icons\//u);
    const original = await images[0]!.getAttribute('src');

    await page.goto(APPEARANCE);
    await page.getByRole('button', { name: 'Icon library' }).click();
    await library.getByRole('button', { name: 'Replace the picture of camera' }).click();
    await library
      .getByLabel('Choose new picture', { exact: true })
      .setInputFiles(solidPng('camera.png', [200, 120, 30]));
    await library.getByRole('button', { name: 'Replace picture' }).click();
    await expect(library.getByRole('button', { name: 'Replace picture' })).toBeHidden();
    await page.goto(SERVICES);
    await Promise.all(images.map((image) => expect(image).not.toHaveAttribute('src', original!)));

    await page.getByRole('button', { name: 'Display' }).click();
    await page.getByRole('radio', { name: 'Table' }).click();
    await page.keyboard.press('Escape');
    // Not the menu that was just closed.
    await expect(page.getByRole('dialog')).toBeHidden();
    const table = page.getByRole('table', { name: 'Services' });
    // The header row and every card of the page.
    await expect(table.getByRole('row')).toHaveCount(43);
    // From 1280 px a side column shows the details; below it they open in a sheet over the table.
    await page.setViewportSize({ width: 1100, height: 800 });
    const details = table.getByRole('button', { name: 'Details of Node 40' });
    await details.click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByRole('heading', { name: 'Node 40' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(details).toBeFocused();

    await page.getByRole('button', { name: 'Display' }).click();
    await page.getByRole('radio', { name: 'Status grid' }).click();
    await page.keyboard.press('Escape');
    await expect(serviceInGroup(page, 'Rack', 'Node 40')).toBeVisible();
  });
});
