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

// The browser asks for brotli only over HTTPS or on localhost, so both encodings must be served.
test('static files are served precompressed', async ({ request }) => {
  const index = await request.get('/');
  const script = /src="(\/assets\/[^"]+\.js)"/u.exec(await index.text())?.[1];
  expect(script).toBeDefined();
  const encodings = ['br', 'gzip'];
  const responses = await Promise.all(
    encodings.map((encoding) => request.get(script!, { headers: { 'accept-encoding': encoding } })),
  );
  for (const [i, response] of responses.entries()) {
    const encoding = encodings[i]!;
    expect(response.headers(), encoding).toMatchObject({
      'content-encoding': encoding,
      vary: 'Accept-Encoding',
      ...securityHeaders,
    });
    // A precompressed file has a known size; compressing on the fly would not.
    expect(response.headers()['content-length'], encoding).toBeDefined();
  }
});
