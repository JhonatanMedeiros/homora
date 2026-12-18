import type { AddressInfo } from 'node:net';
import { it as test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync as readSync } from 'node:fs';
import { collect, collectState, selectInventory, selectState } from './docker.js';
import { publish, publishState } from './publish.js';

test('maps container state exactly like the application and drops everything else', () => {
  const fixture = JSON.parse(
    readSync(
      new URL('../../../packages/widgets/src/docker-state.fixture.json', import.meta.url),
      'utf8',
    ),
  );
  const result = selectState(fixture.input);
  assert.deepEqual(result, { version: 1, ...fixture.expected });
  assert.equal(JSON.stringify(result).includes('secret'), false);
  assert.equal(JSON.stringify(result).includes('private'), false);
  const many = Array.from({ length: 1001 }, (_, n) => ({
    Id: n.toString(16).padStart(64, '0'),
    State: 'exited',
  }));
  assert.equal(selectState(many).truncated, true);
  assert.equal(selectState(many).containers.length, 1000);
  assert.equal(selectState([null, many[0], many[0]]).incomplete, true);
  assert.throws(() => selectState({}));
});

test('publishes state only to a verified HTTPS origin', async () => {
  await assert.rejects(publishState('http://example.test', 'a'.repeat(64), selectState([])));
});

test('sends only discovery labels, strips environment and unrelated labels', () => {
  const result = selectInventory([
    {
      Id: 'a'.repeat(64),
      Names: ['/one', '/other'],
      Labels: { 'homora.url': 'https://example.test', 'private-token': 'secret' },
      Env: ['secret'],
    },
  ]);
  assert.deepEqual(result, {
    containers: [
      { Id: 'a'.repeat(64), Names: ['/one'], Labels: { 'homora.url': 'https://example.test' } },
    ],
  });
  assert.throws(() => selectInventory(Array.from({ length: 1001 }, () => ({}))));
  assert.throws(() => selectInventory([{ Id: 'bad', Names: [] }]));
});
test('requires an HTTPS origin and a valid token before connecting', async () => {
  await assert.rejects(publish('http://example.test', 'a'.repeat(64), { containers: [] }));
  await assert.rejects(publish('https://example.test/path', 'a'.repeat(64), { containers: [] }));
  await assert.rejects(publish('https://example.test', 'bad', { containers: [] }));
});

test('reads a Docker Unix socket and sends only selected data to verified HTTPS', async ({
  skip,
}) => {
  const { mkdtempSync, readFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { execFileSync } = await import('node:child_process');
  const { createServer: createHttp } = await import('node:http');
  const { createServer: createHttps } = await import('node:https');
  const dir = mkdtempSync(join(tmpdir(), 'homora-agent-test-'));
  try {
    try {
      execFileSync(
        'openssl',
        [
          'req',
          '-x509',
          '-newkey',
          'rsa:2048',
          '-nodes',
          '-keyout',
          join(dir, 'key'),
          ' -out'.trim(),
          join(dir, 'cert'),
          '-days',
          '1',
          '-subj',
          '/CN=localhost',
          '-addext',
          'subjectAltName=IP:127.0.0.1',
        ],
        { stdio: 'ignore' },
      );
    } catch {
      skip('openssl unavailable');
      return;
    }
    const docker = createHttp((_req, res) => {
      res.setHeader('content-type', 'application/json');
      res.end(
        JSON.stringify([
          {
            Id: 'a'.repeat(64),
            Names: ['/app'],
            Labels: { 'homora.url': 'https://example.test', private: 'secret' },
          },
        ]),
      );
    });
    await new Promise<void>((resolve) => {
      docker.listen(join(dir, 'docker.sock'), () => resolve());
    });
    let received: { auth?: string; body: { containers: unknown[]; version?: number } } | undefined;
    let path: string | undefined;
    const tls = createHttps(
      { key: readFileSync(join(dir, 'key')), cert: readFileSync(join(dir, 'cert')) },
      (req, res) => {
        void (async () => {
          let raw = '';
          for await (const chunk of req) raw += chunk;
          received = { auth: req.headers.authorization, body: JSON.parse(raw) };
          path = req.url;
          res.writeHead(204);
          res.end();
        })();
      },
    );
    await new Promise<void>((resolve) => {
      tls.listen(0, '127.0.0.1', () => resolve());
    });
    try {
      const inventory = await collect(join(dir, 'docker.sock'));
      const origin = `https://127.0.0.1:${(tls.address() as AddressInfo).port}`;
      await assert.rejects(publish(origin, 'a'.repeat(64), inventory));
      await publish(origin, 'a'.repeat(64), inventory, readFileSync(join(dir, 'cert')));
      assert.equal(received?.auth, `Bearer ${'a'.repeat(64)}`);
      assert.equal(JSON.stringify(received?.body).includes('secret'), false);
      assert.equal(received?.body.containers.length, 1);
      assert.equal(path, '/docker-push/inventory');
      const state = await collectState(join(dir, 'docker.sock'));
      await publishState(origin, 'a'.repeat(64), state, readFileSync(join(dir, 'cert')));
      assert.equal(path, '/docker-push/state');
      assert.equal(received?.body.version, 1);
      assert.equal(JSON.stringify(received?.body).includes('secret'), false);
    } finally {
      await Promise.all([
        new Promise<void>((resolve) => {
          docker.close(() => resolve());
        }),
        new Promise<void>((resolve) => {
          tls.close(() => resolve());
        }),
      ]);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
