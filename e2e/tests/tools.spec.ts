import { readFile } from 'node:fs/promises';
import { addService, createAccount, signIn, signOut } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';

const sentinel = 'synthetic-toolbox-sentinel';

test('uses local tools without sending their text to Homora', async ({ page }) => {
  const leaked: string[] = [];
  page.on('request', (request) => {
    const body = request.postData() ?? '';
    if (body.includes(sentinel) || request.url().includes(sentinel)) leaked.push(request.url());
  });

  await createAccount(page);
  await signOut(page);
  await page.goto('/tools');
  await expect(page.getByRole('heading', { name: 'Tools', exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Tools', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Add JSON formatter to favorites' }).click();
  await expect(page.getByRole('heading', { name: 'Favorites' })).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Remove JSON formatter from favorites' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Search or run a command' }).click();
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await palette.getByPlaceholder('Search services or run a command').fill('JSON formatter');
  await palette.getByRole('option', { name: 'JSON formatter' }).click();
  await expect(page.getByRole('heading', { name: 'JSON formatter' })).toBeVisible();

  await page.locator('#json-file').setInputFiles({
    name: 'notes.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{'),
  });
  await expect(page.getByRole('alert')).toHaveText('That JSON is invalid at line 1, column 2.');
  await page.getByLabel('JSON').fill(`{"name":"${sentinel}"}`);
  const result = page.getByRole('heading', { name: 'Result', exact: true }).locator('..');
  await expect(result.getByText(sentinel)).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('formatted.json');
  const filePath = await download.path();
  if (!filePath) throw new Error('The browser did not keep the download.');
  expect(await readFile(filePath, 'utf8')).toContain(sentinel);
  expect(leaked).toEqual([]);
  expect(page.url()).not.toContain(sentinel);

  await page.goto('/tools/compose');
  await expect(page.getByRole('group', { name: 'Relationship diagram' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'web' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'db' }).first()).toBeVisible();
  await expect(page.getByLabel('Compose file')).not.toHaveValue(new RegExp(sentinel, 'u'));

  await page.goto('/tools/regex');
  await expect(page.getByText('Matches: 2')).toBeVisible();
  await page.getByLabel('Pattern').fill('(');
  await expect(page.getByRole('alert')).toHaveText('That pattern is not valid JavaScript.');
  await page.getByLabel('Pattern').fill('port');
  await expect(page.getByText('Matches: 2')).toBeVisible();

  page.once('dialog', (dialog) => {
    void dialog.accept();
  });
  await page.goto('/services');
  await addService(page, {
    name: 'Archive',
    url: 'https://archive.homora.test',
    category: 'Lab',
  });
  await page.goto('/tools/qr');
  await expect(page.getByText('https://files.example/library', { exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'QR code' })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Service' }).click();
  await page.getByRole('option', { name: 'Archive' }).click();
  await expect(page.getByText('https://archive.homora.test/', { exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'QR code' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Generate code' }).click();
  await expect(page.getByRole('img', { name: 'QR code' })).toBeVisible();
  await expect(page.locator('a[href*="archive.homora.test"]')).toHaveCount(0);
  expect(leaked).toEqual([]);
});
