import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  buildNginxConfig,
  CONTENT_SECURITY_POLICY,
  createShutdownHandler,
  isValidTrustedProxy,
  SECURITY_HEADERS,
  SHUTDOWN_SIGNALS,
} from '../../docker/start.mjs';

/** Extracts the body of a named nginx `location` block (blocks here contain no nested braces). */
function locationBlock(config, matcher) {
  const escaped = matcher.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);
  const match = new RegExp(`location\\s+${escaped}\\s*\\{([^{}]*)\\}`, 'u').exec(config);
  assert.ok(match, `missing location block: ${matcher}`);
  return match[1];
}

/** Strips all `location ... { ... }` blocks so server-level directives can be asserted alone. */
function withoutLocations(config) {
  return config.replaceAll(/location\s+[^{]+\{[^{}]*\}/gu, '');
}

function assertCompression(config, label) {
  assert.match(config, /\bserver_tokens\s+off;/u, `${label}: server_tokens off`);
  assert.match(config, /\bgzip\s+on;/u, `${label}: gzip on`);
  assert.match(config, /\bgzip_vary\s+on;/u, `${label}: gzip_vary on`);
  assert.match(config, /\bgzip_proxied\s+any;/u, `${label}: gzip_proxied any`);

  const gzipTypes = /\bgzip_types\s+([^;]+);/u.exec(config);
  assert.ok(gzipTypes, `${label}: gzip_types`);
  for (const type of [
    'text/plain',
    'text/css',
    'application/json',
    'application/javascript',
    'image/svg+xml',
  ])
    assert.ok(gzipTypes[1].includes(type), `${label}: gzip_types includes ${type}`);
  assert.ok(!gzipTypes[1].includes('text/html'), `${label}: gzip_types omits implicit text/html`);
}

function assertSecurityAndCaching(config, label) {
  const serverScope = withoutLocations(config);
  const assetsBlock = locationBlock(config, '/assets/');
  const indexBlock = locationBlock(config, '= /index.html');

  assert.match(
    assetsBlock,
    /add_header\s+Cache-Control\s+"public, max-age=31536000, immutable"\s+always;/u,
    `${label}: /assets/ immutable Cache-Control`,
  );
  assert.match(
    indexBlock,
    /add_header\s+Cache-Control\s+"no-cache"\s+always;/u,
    `${label}: /index.html no-cache Cache-Control`,
  );

  // Any location block with add_header drops server-level add_header directives in nginx,
  // so every security header must be present at server level and in both cache locations.
  for (const [scopeName, scope] of [
    ['server', serverScope],
    ['location /assets/', assetsBlock],
    ['location = /index.html', indexBlock],
  ]) {
    for (const [name, value] of SECURITY_HEADERS) {
      const directive = `add_header ${name} "${value}" always;`;
      assert.ok(scope.includes(directive), `${label} (${scopeName}) missing: ${directive}`);
    }
  }
}

function assertProxyLocations(config, label) {
  for (const matcher of [
    '= /api/appearance/background',
    '~ ^/(api/|mcp$|docker-push/(inventory|state)$)',
  ]) {
    const block = locationBlock(config, matcher);
    assert.match(block, /\bproxy_http_version\s+1\.1;/u, `${label} (${matcher}): HTTP/1.1`);
    assert.match(
      block,
      /\bproxy_set_header\s+X-Forwarded-Proto\s+\$scheme;/u,
      `${label} (${matcher}): X-Forwarded-Proto`,
    );
  }
}

function assertHardenedNginxConfig(config, label) {
  assertCompression(config, label);
  assertSecurityAndCaching(config, label);
  assertProxyLocations(config, label);
}

test('default.conf.template and start.mjs share hardened nginx security, gzip, cache, and proxy settings', async () => {
  const template = await readFile('docker/default.conf.template', 'utf8');
  const rendered = buildNginxConfig('127.0.0.1');

  assertHardenedNginxConfig(template, 'docker/default.conf.template');
  assertHardenedNginxConfig(rendered, 'docker/start.mjs');

  // Verify the CSP permits Homora's runtime needs without loosening script execution.
  assert.ok(CONTENT_SECURITY_POLICY.includes("default-src 'self'"));
  assert.ok(CONTENT_SECURITY_POLICY.includes("script-src 'self'"));
  assert.ok(!CONTENT_SECURITY_POLICY.includes("'unsafe-eval'"));
  assert.ok(CONTENT_SECURITY_POLICY.includes("style-src 'self' 'unsafe-inline'"));
  assert.ok(CONTENT_SECURITY_POLICY.includes("img-src 'self' data: blob: https: http:"));
  assert.ok(CONTENT_SECURITY_POLICY.includes("font-src 'self' data:"));
  assert.ok(CONTENT_SECURITY_POLICY.includes("connect-src 'self'"));
  assert.ok(CONTENT_SECURITY_POLICY.includes("object-src 'none'"));
  assert.ok(CONTENT_SECURITY_POLICY.includes("base-uri 'self'"));
  assert.ok(CONTENT_SECURITY_POLICY.includes("frame-ancestors 'none'"));
});

test('isValidTrustedProxy accepts IPs and CIDRs and rejects config injection', () => {
  for (const valid of ['127.0.0.1', '10.0.0.0/8', '172.16.0.0/12', '::1', 'fd00::/8'])
    assert.equal(isValidTrustedProxy(valid), true, valid);
  for (const invalid of ['127.0.0.1; add_header X-Test 1', '10.0.0.1/33', '::1/129', 'localhost'])
    assert.equal(isValidTrustedProxy(invalid), false, invalid);
});

test('start.mjs sends SIGTERM to node and SIGQUIT (graceful shutdown) to nginx', () => {
  assert.equal(SHUTDOWN_SIGNALS.node, 'SIGTERM');
  assert.equal(SHUTDOWN_SIGNALS.nginx, 'SIGQUIT');

  const killed = [];
  const makeChild = (name, exitCode = null) => ({
    exitCode,
    kill(signal) {
      killed.push([name, signal]);
    },
  });

  let recordedCode = null;
  const shutdown = createShutdownHandler(
    [
      { child: makeChild('node'), stopSignal: SHUTDOWN_SIGNALS.node },
      { child: makeChild('nginx'), stopSignal: SHUTDOWN_SIGNALS.nginx },
      { child: makeChild('already-exited', 0), stopSignal: 'SIGTERM' },
    ],
    {
      timeoutMs: 60_000,
      setExitCode: (code) => {
        recordedCode = code;
      },
    },
  );

  shutdown.stop(0);
  // Idempotent once stopping.
  shutdown.stop(1);

  assert.equal(shutdown.isStopping(), true);
  assert.equal(recordedCode, 0);
  assert.deepEqual(killed, [
    ['node', 'SIGTERM'],
    ['nginx', 'SIGQUIT'],
  ]);
});
