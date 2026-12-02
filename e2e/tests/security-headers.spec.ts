import { expect, test } from '../support/fixtures.js';

const securityHeaders = {
  'x-frame-options': 'DENY',
  'content-security-policy': "frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
};

// Exact values also catch a header sent twice, once by nginx and once by the backend.
test('every kind of response refuses to be framed', async ({ request }) => {
  const index = await request.get('/');
  const script = /src="(\/assets\/[^"]+\.js)"/u.exec(await index.text())?.[1];
  expect(script).toBeDefined();
  const responses = {
    'the interface': index,
    'a client-side route': await request.get('/status'),
    'a static asset': await request.get(script!),
    'the health check': await request.get('/api/health'),
    'a signed-in API route without a session': await request.get('/api/groups'),
    'the anonymous public status': await request.get('/api/public/status'),
    'the MCP endpoint': await request.post('/mcp', { data: {} }),
  };
  for (const [name, response] of Object.entries(responses))
    expect(response.headers(), name).toMatchObject(securityHeaders);
});
