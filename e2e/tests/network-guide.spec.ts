import { createAccount } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';

test('the Network guide sets the area up by hand and stays hidden once put away', async ({
  page,
}) => {
  await createAccount(page);
  await page.goto('/network');
  const guide = page.getByRole('region', { name: 'Set up your network' });
  const step = (name: string) => expect(guide.getByRole('heading', { name })).toBeVisible();

  // The address to check is a real one, so this step is left alone.
  await step('Know whether the internet is up');
  await guide.getByRole('button', { name: 'Skip', exact: true }).click();

  await step('Connect what knows your network');
  await guide.getByRole('radio', { name: 'None of these' }).click();
  await guide.getByRole('button', { name: 'Continue without an integration' }).click();

  await step('Register your devices');
  await guide.getByRole('button', { name: 'Add device' }).click();
  const form = page.getByRole('dialog', { name: 'Add device' });
  await form.getByLabel('Name', { exact: true }).fill('Synthetic router');
  await form.getByRole('button', { name: 'Save' }).click();

  await step('Show where the internet enters');
  await guide.getByRole('combobox').click();
  await page.getByRole('option', { name: 'Synthetic router' }).click();
  await guide.getByRole('button', { name: 'It is this one' }).click();

  // What was done and what was skipped are the server's, so a reload changes neither.
  await step('Draw your home');
  await page.reload();
  await step('Draw your home');
  await guide.getByRole('button', { name: 'Skip', exact: true }).click();
  await step('You know the way around');
  await guide.getByRole('button', { name: 'See my network' }).click();
  await expect(guide).toBeHidden();
  await page.reload();
  await page.getByRole('button', { name: 'How to use' }).click();
  await step('You know the way around');

  await page.goto('/network/topology');
  await expect(page.getByText('Synthetic router').first()).toBeVisible();
});

test('the Network guide opens the form of the equipment that was chosen', async ({ page }) => {
  await createAccount(page);
  await page.goto('/network');
  const guide = page.getByRole('region', { name: 'Set up your network' });
  await guide.getByRole('button', { name: 'Skip', exact: true }).click();
  await guide.getByRole('radio', { name: 'Omada' }).click();
  await guide.getByRole('link', { name: 'Connect Omada' }).click();
  await expect(page).toHaveURL(/\/manage\/integrations$/u);
  await expect(page.getByRole('dialog')).toContainText('Omada');
});
