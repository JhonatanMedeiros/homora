import { expect, test } from '../support/fixtures.js';

// The agent's four report paths must cross the bundled nginx. Without a credential the API answers
// 401 as JSON; a path nginx does not forward is answered by nginx itself (405, HTML).
for (const path of ['inventory', 'state', 'checks', 'capacity'])
  test(`/docker-push/${path} reaches the API and refuses a missing credential`, async ({
    request,
  }) => {
    const response = await request.post(`/docker-push/${path}`, { data: {} });
    expect(response.status()).toBe(401);
    expect(response.headers()['content-type']).toContain('application/json');
  });
