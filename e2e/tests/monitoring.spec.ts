import { addService, createAccount, expectStatusCount } from '../support/actions.js';
import { test } from '../support/fixtures.js';

test.use({ monitoringTarget: true });

test('shows a service online, then offline when its target stops', async ({ page, homora }) => {
  // The shortest check interval is 30 s and the monitor looks for due checks every 10 s, so going
  // offline takes about 35 s by design.
  test.setTimeout(90_000);
  await createAccount(page);
  await addService(page, {
    name: 'Target',
    url: `http://${homora.targetHost}:8000`,
    category: 'E2E',
    interval: 30,
    allowPrivate: true,
  });
  await page.goto('/services');
  await expectStatusCount(page, 'Online', 1);

  await homora.stopTarget();
  await expectStatusCount(page, 'Offline', 1);
});
