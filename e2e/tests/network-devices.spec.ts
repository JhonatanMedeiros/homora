import { createAccount } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';

test('registers a device with no controller, finds it and removes it', async ({ page }) => {
  await createAccount(page);
  await page.goto('/network/devices');
  await expect(page.getByText(/No connected source reports individual devices/u)).toBeVisible();

  await page.getByRole('button', { name: 'Add device' }).click();
  const form = page.getByRole('dialog', { name: 'Add device' });
  await form.getByLabel('Name', { exact: true }).fill('Synthetic printer');
  await form.getByLabel('Notes').fill('Upstairs');
  await form.getByLabel('MAC addresses').fill('00:00:5E:00:53:01');
  await form.getByRole('button', { name: 'Save' }).click();

  // The sheet has its own address, so it survives a reload with what the server kept.
  await expect(page.getByRole('heading', { name: 'Synthetic printer' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Upstairs')).toBeVisible();
  await expect(page.getByText('00:00:5e:00:53:01')).toBeVisible();

  await page.goto('/network/devices');
  await page.getByRole('searchbox').fill('nothing like this');
  await expect(page.getByText('No device matches these filters.')).toBeVisible();
  await page.getByRole('searchbox').fill('00:53:01');
  await page.getByRole('link', { name: 'Synthetic printer' }).click();

  await page.getByRole('button', { name: 'Remove device' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove device' }).click();
  await expect(page.getByText('No devices yet', { exact: false })).toBeVisible();
});
