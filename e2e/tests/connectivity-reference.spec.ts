import { addService, createAccount } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';

test('holds a public service while its connectivity reference is down', async ({ page }) => {
  // Each new monitor is checked on the next cycle, about 10 s. The reference must already be
  // down, or the service's first failure would open an incident (the default threshold is 1).
  test.setTimeout(120_000);
  await createAccount(page);

  await page.goto('/manage/probes');
  await page.getByRole('button', { name: 'Add probe' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add probe' });
  await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill('Reference');
  await dialog.getByRole('radio', { name: /^HTTP\(S\)/u }).click();
  await dialog
    .getByRole('textbox', { name: 'Address', exact: true })
    .fill('http://hold-reference.invalid');
  await dialog.getByRole('switch', { name: 'Use as connectivity reference' }).click();
  await dialog.getByRole('button', { name: 'Save probe' }).click();
  await expect(dialog).toBeHidden();

  const reference = page.getByRole('listitem').filter({ hasText: 'Reference' });
  await expect(async () => {
    await page.reload();
    await expect(reference.getByText('Offline', { exact: true })).toBeVisible({ timeout: 2_000 });
    await expect(reference.getByText('http://hold-reference.invalid')).toBeVisible();
  }).toPass({ intervals: [3_000], timeout: 60_000 });

  await addService(page, {
    name: 'Library',
    url: 'http://held-target.invalid',
    category: 'E2E',
  });
  await page.goto('/services');
  const service = page.getByRole('region', { name: /^E2E\b/u });
  await expect(async () => {
    await page.reload();
    await expect(service.getByText('Not checked', { exact: true })).toBeVisible({ timeout: 2_000 });
    await expect(service.getByText(/Homora is offline/u)).toBeVisible();
    await expect(service.getByText('Offline', { exact: true })).toHaveCount(0);
  }).toPass({ intervals: [3_000], timeout: 60_000 });

  await page.getByRole('button', { name: 'Details of Library' }).click();
  const selected = page.getByRole('region', { name: 'Selected service' });
  await expect(selected.getByText('No incidents recorded yet.')).toBeVisible();
  await expect(selected.getByText('1 (0 failed, 1 unknown)')).toBeVisible();

  await page.goto('/manage/probes');
  await page.getByRole('button', { name: 'Incidents of Reference' }).click();
  const incidents = page.getByRole('dialog');
  await expect(incidents.getByText('In progress')).toBeVisible();
  await expect(incidents.getByText('No incidents recorded yet.')).toHaveCount(0);
});
