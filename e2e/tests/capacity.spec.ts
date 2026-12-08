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
  await page.goto('/manage/settings/alerts');
  const capacity = page.getByRole('region', { name: 'Capacity monitoring' });
  await capacity.getByRole('combobox', { name: 'Source', exact: true }).click();
  await page.getByRole('option', { name: 'Synthetic agent' }).click();
  await capacity.getByRole('textbox', { name: 'Display name' }).fill('Synthetic memory');
  await capacity.getByRole('button', { name: 'Add metric' }).click();
  await expect(capacity.getByText('Synthetic memory', { exact: true })).toBeVisible();
  await capacity.getByRole('button', { name: 'Alert rule' }).click();
  await capacity.getByRole('button', { name: 'Save alert rule' }).click();
  await capacity.getByRole('combobox', { name: 'Maintenance schedule' }).click();
  await page.getByRole('option', { name: 'Synthetic monitor' }).click();
  await capacity.getByRole('button', { name: 'Save maintenance link' }).click();
  await expect(capacity.getByRole('combobox', { name: 'Maintenance schedule' })).toHaveText(
    'Synthetic monitor',
  );
  await homora.restart();
  await page.reload();
  await expect(capacity.getByText('Synthetic memory', { exact: true })).toBeVisible();
  await expect(capacity.getByRole('combobox', { name: 'Maintenance schedule' })).toHaveText(
    'Synthetic monitor',
  );
});
