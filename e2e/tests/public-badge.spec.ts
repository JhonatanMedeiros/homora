import { addService, createAccount } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';

// The badge is the second anonymous path. It must reach the API through nginx, keep refusing framing
// and answer a private or unknown service exactly like a slug that never existed.
test('serves a status badge for a public service and hides it again when it turns private', async ({
  page,
  request,
  homora,
}) => {
  const headers = { origin: homora.url };
  await createAccount(page);
  await addService(page, { name: 'Library', url: 'http://badge-target.invalid', category: 'E2E' });

  const [service] = (await (await page.request.get('/api/services')).json()) as [{ id: number }];
  expect(
    (await page.request.put('/api/public-status/admin', { headers, data: { enabled: true } })).ok(),
  ).toBe(true);
  const setPublic = (isPublic: boolean) =>
    page.request.put(`/api/services/${service.id}/public`, { headers, data: { isPublic } });
  expect((await setPublic(true)).ok()).toBe(true);

  await page.goto('/manage/settings/public');
  await expect(page.getByRole('button', { name: 'Copy Markdown' })).toBeVisible();

  const admin = (await (await page.request.get('/api/public-status/admin')).json()) as {
    badges: { slug: string }[];
  };
  const slug = admin.badges[0]!.slug;
  const badge = await request.get(`/api/public/badge/${slug}.svg`);
  expect(badge.status()).toBe(200);
  expect(badge.headers()).toMatchObject({
    'content-type': expect.stringContaining('image/svg+xml'),
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'content-security-policy': "frame-ancestors 'none'",
  });
  const svg = await badge.text();
  expect(svg).toContain('Library');
  expect(svg).not.toContain('badge-target');

  const unknown = await request.get(`/api/public/badge/${'0'.repeat(32)}.svg`);
  expect(unknown.status()).toBe(404);
  const unknownBody = await unknown.text();

  expect((await setPublic(false)).ok()).toBe(true);
  const hidden = await request.get(`/api/public/badge/${slug}.svg`);
  expect(hidden.status()).toBe(404);
  expect(await hidden.text()).toBe(unknownBody);
});
