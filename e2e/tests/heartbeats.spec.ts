import { addService, createAccount } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';

test('creates, pauses and removes a heartbeat through the web interface', async ({
  page,
  homora,
}) => {
  await createAccount(page);
  await addService(page, { name: 'Archive', url: 'https://archive.homora.test', category: 'Lab' });
  await page.getByRole('button', { name: 'Monitoring', exact: true }).click();
  await page.getByRole('link', { name: 'Heartbeats', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Heartbeats', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add heartbeat' }).click();
  const form = page.getByRole('dialog', { name: 'Add heartbeat' });
  await form.getByLabel('Name', { exact: true }).fill('Backup job');
  await form.getByRole('combobox', { name: 'Associated service (optional)' }).click();
  await page.getByRole('option', { name: 'Archive · Lab' }).click();
  await form.getByRole('button', { name: 'Preview deadlines' }).click();
  await expect(form.getByText('Next scheduled times and deadlines')).toBeVisible();
  await form.getByRole('button', { name: 'Save heartbeat' }).click();
  const token = page.getByRole('dialog', { name: 'Save this token now' });
  await expect(token).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(token).toBeHidden();
  await expect(page.getByText('Backup job', { exact: true })).toBeVisible();
  await page.goto('/services');
  await expect(page.getByText('Backup job: Waiting for first signal')).toBeVisible();
  await page.getByRole('link', { name: 'Heartbeats', exact: true }).click();
  const edit = page.getByRole('button', { name: 'Edit: Backup job' });
  await edit.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Edit Backup job' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(edit).toBeFocused();
  await page.getByRole('button', { name: 'Pause: Backup job' }).click();
  await expect(page.getByRole('button', { name: 'Resume: Backup job' })).toBeVisible();
  await homora.restart();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Resume: Backup job' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove: Backup job' }).click();
  const confirmation = page.getByRole('alertdialog', { name: 'Delete Backup job?' });
  await confirmation.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('No heartbeats yet')).toBeVisible();
});
