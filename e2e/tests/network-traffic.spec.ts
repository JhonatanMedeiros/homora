import type { Page } from '@playwright/test';
import { createAccount } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';
import { startSyntheticOpenWrt } from '../support/synthetic-openwrt.js';
import { startSyntheticSpeedtest } from '../support/synthetic-speedtest.js';

async function addConnection(
  page: Page,
  type: RegExp,
  source: { url: string; ca: string },
  name: string,
  signIn: () => Promise<void>,
) {
  await page.goto('/manage/integrations');
  await page.getByRole('button', { name: 'Add connection' }).first().click();
  await page.getByRole('button', { name: type }).click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Service URL').fill(source.url);
  await signIn();
  await page.getByRole('button', { name: /^Advanced/u }).click();
  await page.locator('#connection-ca').setInputFiles({
    name: 'ca.pem',
    mimeType: 'application/x-pem-file',
    buffer: Buffer.from(source.ca),
  });
  await page.getByRole('checkbox', { name: /private network/iu }).click();
  await page.getByRole('button', { name: 'Save and test' }).click();
  await expect(page.getByText(`Connection to ${name} succeeded.`)).toBeVisible();
}

test('records router traffic only when asked, and reads the speed-test history', async ({
  page,
}) => {
  const [router, speedtest] = await Promise.all([
    startSyntheticOpenWrt(),
    startSyntheticSpeedtest(),
  ]);
  try {
    await createAccount(page);
    await addConnection(page, /OpenWrt/u, router, 'Synthetic router', async () => {
      await page.getByLabel('Username').fill('homora');
      await page.getByLabel('Password', { exact: true }).fill('synthetic-secret');
    });
    await addConnection(page, /Speedtest Tracker/u, speedtest, 'Synthetic speed', () =>
      page.getByLabel('API token', { exact: true }).fill('synthetic-token'),
    );

    await page.goto('/network/traffic');
    await expect(page.getByText(/^Recording is off\./u)).toBeVisible();
    await page.getByRole('button', { name: 'Start recording: Synthetic router' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Start recording: Synthetic router' })
      .click();
    // The first reading happens at once; a rate needs a second one, a minute later.
    await expect(page.getByText(/^Nothing was measured in this period\./u)).toBeVisible();
    await expect(page.getByRole('combobox', { name: /Interface of Synthetic router/u })).toHaveText(
      /eth1 \(wan\)/u,
    );

    await page.goto('/network/internet');
    const failed = page.getByRole('row').filter({ hasText: 'Failed' });
    await expect(failed.getByRole('cell', { name: 'Not reported' })).toHaveCount(4);
    await expect(
      page.getByRole('row').filter({ hasText: 'Completed' }).getByRole('cell', { name: '1.5 ms' }),
    ).toBeVisible();
    await expect(page.getByRole('img', { name: /Latency of the tests/u })).toBeVisible();
  } finally {
    await Promise.all([router.stop(), speedtest.stop()]);
  }
});
