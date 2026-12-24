import { addService, createAccount } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';

test.use({ monitoringTarget: true });

test('configures capacity and a maintenance link, retaining both after restart', async ({
  page,
  homora,
}) => {
  await createAccount(page);
  await addService(page, {
    name: 'Synthetic monitor',
    url: `http://${homora.targetHost}:8000`,
    category: 'E2E',
    allowPrivate: true,
  });
  const sourceStatus = await page.evaluate(async () => {
    const response = await fetch('/api/discovery/sources', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Synthetic agent' }),
    });
    return response.status;
  });
  expect(sourceStatus).toBe(201);
  await page.goto('/manage/capacity');
  await page.getByRole('button', { name: 'Add metric' }).click();
  const panel = page.getByRole('dialog', { name: 'Add metric' });
  await panel.getByRole('combobox', { name: 'Source', exact: true }).click();
  await page.getByRole('option', { name: 'Synthetic agent' }).click();
  await panel.getByRole('textbox', { name: 'Display name' }).fill('Synthetic memory');
  await panel.getByRole('button', { name: 'Add metric' }).click();

  const title = page.getByRole('heading', { name: 'Synthetic memory' });
  await expect(title).toBeVisible();
  const rule = page.getByRole('form', { name: 'Alert rule' });
  await rule.getByRole('button', { name: 'Relaxed' }).click();
  await rule.getByRole('button', { name: 'Save alert rule' }).click();
  await expect(rule.getByText('Rule saved.')).toBeVisible();
  const schedule = page.getByRole('combobox', { name: 'Maintenance schedule' });
  await schedule.click();
  await page.getByRole('option', { name: 'Synthetic monitor' }).click();
  await page.getByRole('button', { name: 'Save maintenance link' }).click();
  await expect(schedule).toHaveText('Synthetic monitor');
  await homora.restart();
  await page.reload();
  await expect(title).toBeVisible();
  await expect(rule.getByRole('spinbutton', { name: 'Critical at %' })).toHaveValue('95');
  await expect(schedule).toHaveText('Synthetic monitor');
});
