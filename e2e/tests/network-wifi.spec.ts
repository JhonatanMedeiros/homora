import { createAccount } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';
import { OMADAC_ID, SITE_ID, startSyntheticOmada } from '../support/synthetic-omada.js';

test('collects from a synthetic controller only after consent, per access point', async ({
  page,
}) => {
  const controller = await startSyntheticOmada();
  try {
    await createAccount(page);
    await page.goto('/manage/integrations');
    await page.getByRole('button', { name: 'Add connection' }).first().click();
    await page.getByRole('button', { name: /TP-Link Omada/u }).click();
    await page.getByLabel('Name', { exact: true }).fill('Synthetic controller');
    await page.getByLabel('Service URL').fill(controller.url);
    await page.getByLabel('Omada ID').fill(OMADAC_ID);
    await page.getByLabel('Site ID').fill(SITE_ID);
    await page.getByLabel('Client ID').fill('synthetic-client');
    await page.getByLabel('Client secret', { exact: true }).fill('synthetic-secret');
    await page.getByRole('button', { name: /^Advanced/u }).click();
    await page.locator('#connection-ca').setInputFiles({
      name: 'controller.pem',
      mimeType: 'application/x-pem-file',
      buffer: Buffer.from(controller.ca),
    });
    await page.getByRole('checkbox', { name: /private network/iu }).click();
    await page.getByRole('button', { name: 'Save and test' }).click();
    await expect(page.getByText('Connection to Synthetic controller succeeded.')).toBeVisible();

    await page.goto('/network/wifi');
    await expect(page.getByText(/Individual collection is off/u)).toBeVisible();
    await page.getByRole('button', { name: 'Turn on collection' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Turn on collection' }).click();

    await expect(page.getByText('3 connected, 2 on Wi-Fi, 1 wired')).toBeVisible();
    const points = page.getByRole('list', { name: 'Access points of Synthetic controller' });
    await expect(points.getByRole('heading', { name: 'Synthetic AP shed' })).toBeVisible();
    await page.getByRole('button', { name: 'Clients of Synthetic AP hall (2)' }).click();
    await expect(points.getByText(/5 GHz · -58 dBm · 192\.0\.2\.21/u)).toBeVisible();
    await expect(points.getByText('synthetic-desktop')).toHaveCount(0);

    // The same reading on the Devices tab, where an item becomes a device by a person's choice.
    await page.goto('/network/devices');
    await expect(page.getByText('synthetic-desktop')).toBeVisible();
    await expect(page.getByText('Synthetic AP hall').first()).toBeVisible();

    // The first reading is the starting point: it is covered, and announces nobody.
    await page.goto('/network/events');
    await expect(page.getByText(/Synthetic controller: readings kept since/u)).toBeVisible();
    await expect(page.getByText('Nothing recorded in this period.')).toBeVisible();
  } finally {
    await controller.stop();
  }
});
