import { expect, test } from '../support/fixtures.js';

// The agent's four report paths must cross the bundled nginx. Without a credential the API answers
// 401 as JSON; a path nginx does not forward is answered by nginx itself (405, HTML). One test
// checks all four, because each test starts a container and the paths share every setup step.
test('the four agent report paths reach the API and refuse a missing credential', async ({
  request,
}) => {
  for (const path of ['inventory', 'state', 'checks', 'capacity']) {
    // oxlint-disable-next-line no-await-in-loop
    const response = await request.post(`/docker-push/${path}`, { data: {} });
    expect(response.status(), path).toBe(401);
    expect(response.headers()['content-type'], path).toContain('application/json');
  }
});
