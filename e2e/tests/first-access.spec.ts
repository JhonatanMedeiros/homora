import { createAccount, signIn, signOut } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';

test('creates the account, signs out and signs in again', async ({ page }) => {
  await createAccount(page);
  await signOut(page);
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Everything in its place.' })).toBeVisible();
});
