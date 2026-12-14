import type { Page } from '@playwright/test';
import { account, addService, createAccount } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';

test.use({ monitoringTarget: true });

const SERVICES = ['Media', 'Photos', 'Files', 'Books', 'Recipes', 'Secret vault'];
const HIDDEN = 'Secret vault';

/** Passes the time between two reads of the display, which happen every 30 seconds. */
const nextRead = (display: Page) => display.clock.runFor(31_000);

const position = (display: Page) => display.getByRole('toolbar', { name: 'Presentation controls' });

async function openSettings(display: Page, tab: string) {
  await display.keyboard.press('s');
  const dialog = display.getByRole('dialog', { name: 'TV Mode settings' });
  await dialog.getByRole('tab', { name: tab }).click();
  return dialog;
}

test('presents a saved profile through incidents, a lost connection and an expired session', async ({
  page,
  context,
  homora,
}) => {
  await createAccount(page);
  for (const name of SERVICES) {
    // oxlint-disable-next-line no-await-in-loop -- one dialog at a time
    await addService(page, {
      name,
      url: `http://${homora.targetHost}:8000`,
      category: 'E2E',
      allowPrivate: true,
    });
  }

  const display = await context.newPage();
  // A small display, so that a handful of services already takes more than one page.
  await display.setViewportSize({ width: 390, height: 420 });
  // The display's timers are driven by the test, so rotation and refresh need no waiting.
  await display.clock.install();
  await display.goto('/tv');
  await display.getByRole('button', { name: 'New profile' }).click();
  const naming = display.getByRole('dialog');
  await naming.getByLabel('Profile name').fill('Living room');
  await naming.getByRole('button', { name: 'Save' }).click();
  await display.getByRole('button', { name: 'Start Living room' }).click();

  await expect(display.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible();
  // A long list of services is shown page by page, on time, before the next screen.
  await display.keyboard.press('2');
  await expect(display.getByRole('heading', { level: 1, name: 'Services' })).toBeVisible();
  await expect(position(display)).toContainText(/Page 1\/\d/u);
  await nextRead(display);
  await expect(position(display)).toContainText(/Page 2\/\d/u);

  // A problem reported elsewhere shows as a banner, and the rotation goes on.
  // The first service of an empty installation; its links open the service itself.
  await page.goto('/services/1');
  await page.getByRole('button', { name: 'Report an incident on Media' }).click();
  const report = page.getByRole('dialog', { name: 'Report an incident' });
  await report.getByLabel('Message').fill('Synthetic outage');
  await report.getByRole('button', { name: 'Report', exact: true }).click();
  await expect(report).toBeHidden();
  await nextRead(display);
  const banner = display.getByRole('status').filter({ hasText: '1 active incident' });
  await expect(banner).toContainText('Media');
  await expect(display.getByRole('alert')).toBeHidden();
  await expect(display.getByText('Synthetic outage')).toBeHidden();

  // Opting into the interruption takes the screen until the recovery.
  const incidents = await openSettings(display, 'Incidents');
  await incidents.getByRole('combobox', { name: 'How incidents are shown' }).click();
  await display.getByRole('option', { name: 'Interrupt until recovery' }).click();
  await incidents.getByRole('button', { name: 'Done' }).click();
  await expect(display.getByRole('alert')).toContainText('Media');

  await page.getByRole('button', { name: /^Updates of incident/u }).click();
  const timeline = page.getByRole('dialog', { name: 'Incident timeline' });
  await timeline.getByRole('combobox', { name: 'Status' }).click();
  await page.getByRole('option', { name: 'Resolved' }).click();
  await timeline.getByLabel('Message').fill('Synthetic recovery');
  await timeline.getByRole('button', { name: 'Add update' }).click();
  await expect(timeline.getByText('Synthetic recovery')).toBeVisible();
  await nextRead(display);
  await expect(display.getByRole('status').filter({ hasText: 'Recovered: Media' })).toBeVisible();
  await expect(display.getByRole('alert')).toBeHidden();

  // Without the network the figures say how old they are; with it they are read again.
  await context.setOffline(true);
  await expect(display.getByText(/This display is offline\. Last update:/u)).toBeVisible();
  await context.setOffline(false);
  await expect(display.getByText('Connection restored.')).toBeVisible();

  // What a profile leaves out is nowhere in the presentation, also after a reload.
  const privacy = await openSettings(display, 'Privacy');
  await privacy
    .getByRole('group', { name: 'Services left out' })
    .getByRole('checkbox', { name: HIDDEN })
    .click();
  await privacy.getByRole('button', { name: 'Done' }).click();
  await expect(display.getByText(HIDDEN)).toHaveCount(0);

  await display.reload();
  await display.getByRole('button', { name: 'Start Living room' }).click();
  await expect(display.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible();
  await display.keyboard.press('2');
  await expect(display.getByRole('heading', { level: 1, name: 'Services' })).toBeVisible();
  await expect(display.getByText('Media', { exact: true })).toBeAttached();
  await expect(display.getByText(HIDDEN)).toHaveCount(0);

  // An expired session takes the dashboard off the screen; signing in again asks for a profile.
  await context.clearCookies();
  await nextRead(display);
  await expect(display.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  await expect(display.getByText('Media', { exact: true })).toHaveCount(0);
  await display.getByLabel('Email').fill(account.email);
  await display.getByLabel('Password', { exact: true }).fill(account.password);
  await display.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(display.getByRole('button', { name: 'Start Living room' })).toBeVisible();
});
