import { createAccount } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';
import { startSyntheticOpenWrt } from '../support/synthetic-openwrt.js';

test('reads a synthetic router over ubus, with a lease never counted as presence', async ({
  page,
}) => {
  const router = await startSyntheticOpenWrt();
  try {
    await createAccount(page);
    await page.goto('/manage/integrations');
    await page.getByRole('button', { name: 'Add connection' }).first().click();
    await page.getByRole('button', { name: /OpenWrt/u }).click();
    await page.getByLabel('Name', { exact: true }).fill('Synthetic router');
    await page.getByLabel('Service URL').fill(router.url);
    await page.getByLabel('Username').fill('homora');
    await page.getByLabel('Password', { exact: true }).fill('synthetic-secret');
    await page.getByRole('button', { name: /^Advanced/u }).click();
    await page.locator('#connection-ca').setInputFiles({
      name: 'router.pem',
      mimeType: 'application/x-pem-file',
      buffer: Buffer.from(router.ca),
    });
    await page.getByRole('checkbox', { name: /private network/iu }).click();
    await page.getByRole('button', { name: 'Save and test' }).click();
    await expect(page.getByText('Connection to Synthetic router succeeded.')).toBeVisible();

    await page.goto('/network/wifi');
    await page.getByRole('button', { name: 'Turn on collection' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Turn on collection' }).click();

    await expect(page.getByText('Wired devices are not visible to this source.')).toBeVisible();
    await page.getByRole('button', { name: 'Clients of Synthetic net (phy0-ap0) (1)' }).click();
    await expect(page.getByText(/5 GHz · -58 dBm · 192\.0\.2\.21/u)).toBeVisible();

    // The declared ports, each state said in words; nothing of their addresses.
    await page.goto('/network');
    const ports = page.getByRole('listitem').filter({ hasText: /^(?:eth1|lan\d|sfp)/u });
    await expect(ports).toHaveText([
      /eth1WANLink up2\.5.Gbps/u,
      /lan1LANLink up1.Gbps/u,
      /lan2LANNo link/u,
      /lan3LANPort disabled; cable unknown/u,
      /sfpNo reading/u,
    ]);

    await page.goto('/network/devices');
    await expect(page.getByText('synthetic-desktop')).toBeVisible();
    await expect(page.getByText('Listed, not seen connected').first()).toBeVisible();
  } finally {
    await router.stop();
  }
});
