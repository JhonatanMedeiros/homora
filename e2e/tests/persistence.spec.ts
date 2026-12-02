import { addService, createAccount, serviceInGroup } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';

test('keeps the account, a group and a service across a reload and a restart', async ({
  page,
  homora,
}) => {
  await createAccount(page);
  await addService(page, {
    name: 'Jellyfin',
    url: 'https://jellyfin.homora.test',
    category: 'Media',
  });
  await page.goto('/services');
  await expect(serviceInGroup(page, 'Media', 'Jellyfin')).toBeVisible();

  await page.reload();
  await expect(serviceInGroup(page, 'Media', 'Jellyfin')).toBeVisible();

  await homora.restart();
  await page.reload();
  // Still signed in, so both the database and the session secret survived the restart.
  await expect(serviceInGroup(page, 'Media', 'Jellyfin')).toBeVisible();
});
