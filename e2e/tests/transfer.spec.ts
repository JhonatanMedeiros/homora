import { addService, createAccount, serviceInGroup } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';

test('exports the configuration and imports it into an empty instance', async ({
  page,
  browser,
  extraInstance,
}, testInfo) => {
  const file = testInfo.outputPath('homora-config.yaml');
  const [other] = await Promise.all([
    extraInstance(),
    (async () => {
      await createAccount(page);
      await addService(page, {
        name: 'Jellyfin',
        url: 'https://jellyfin.homora.test',
        category: 'Media',
      });
      await page.goto('/manage/settings/backup');
      const downloading = page.waitForEvent('download');
      await page.getByRole('link', { name: 'Download YAML' }).click();
      await (await downloading).saveAs(file);
    })(),
  ]);
  const context = await browser.newContext({ baseURL: other.url, locale: 'en-US' });
  try {
    const target = await context.newPage();
    await createAccount(target);
    await target.goto('/manage/settings/backup');
    const choosing = target.waitForEvent('filechooser');
    await target.getByRole('button', { name: 'Choose a file' }).click();
    await (await choosing).setFiles(file);
    // Choosing the file shows the preview; nothing changes until the import is confirmed.
    await target.getByRole('button', { name: /^Import \(1\)$/u }).click();
    await target.goto('/services');
    await expect(serviceInGroup(target, 'Media', 'Jellyfin')).toBeVisible();
  } finally {
    await context.close();
  }
});
