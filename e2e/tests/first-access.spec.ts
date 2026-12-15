import { account, createAccount, signIn, signOut } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';

test('creates the account, signs out and signs in again', async ({ page }) => {
  await createAccount(page);
  await signOut(page);
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Everything in its place.' })).toBeVisible();
});

test('limits sign-in attempts through the combined image even with spoofed forwarded addresses', async ({
  page,
  homora,
}) => {
  await createAccount(page);
  await signOut(page);
  // Account setup signs in once, consuming the first attempt in this window.
  for (let i = 0; i < 9; i++) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- observe each attempt before sending the next
    const response = await page.request.post(`${homora.url}/api/auth/sign-in/email`, {
      headers: { origin: homora.url, 'x-forwarded-for': `203.0.113.${i}` },
      data: { email: account.email, password: 'wrong' },
    });
    expect(response.status()).toBe(401);
  }
  const response = await page.request.post(`${homora.url}/api/auth/sign-in/email`, {
    headers: { origin: homora.url, 'x-forwarded-for': '198.51.100.9' },
    data: { email: account.email, password: account.password },
  });
  expect(response.status()).toBe(429);
});
