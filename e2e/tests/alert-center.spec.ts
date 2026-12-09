import { createAccount } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';

test('previews and imports an alert rule only after confirmation', async ({ page }) => {
  await createAccount(page);
  await page.goto('/manage/alerts');
  await page.getByRole('radio', { name: 'Routing rules' }).click();
  await page.getByLabel('Paste alert rules JSON').fill(
    JSON.stringify({
      version: 1,
      rules: [{ priority: 23, enabled: true, selector: {}, action: { kind: 'discard' } }],
    }),
  );
  await page.getByRole('button', { name: 'Preview import' }).click();
  await expect(page.getByText('Rule 1: Ready')).toBeVisible();
  await page.getByRole('button', { name: 'Import ready rules' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Import these alert rules?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Import ready rules' }).click();
  await expect(page.getByRole('status')).toHaveText('Imported 1 rules.');
  await page.reload();
  await page.getByRole('radio', { name: 'Routing rules' }).click();
  await expect(page.getByRole('button', { name: 'Edit rule at priority 23' })).toBeVisible();
});
