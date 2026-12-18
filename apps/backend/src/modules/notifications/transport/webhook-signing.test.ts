import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { afterEach, expect, it, vi } from 'vitest';
import * as network from '../../../core/network/network-request.js';
import { createVault } from '../../../core/vault.js';
import { createNotifications } from '../notifications.js';
import type { Service } from '@homora/shared';

const service = {
  id: 1,
  name: 'Example',
  category: 'Home',
  url: 'https://service.example',
  description: '',
} as Service;
const down = {
  status: 'unavailable',
  reason: 'error-status',
  httpStatus: 502,
  latencyMs: null,
  lastAttempt: new Date(Date.UTC(2026, 0, 1)).toISOString(),
} as const;
const base = { enabled: true, allowPrivate: false, includeUrl: false };
function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'homora-signing-'));
  const path = join(dir, 'db.sqlite');
  const database = createDatabase(path);
  const db = getSqliteHandle(database.db);
  db.prepare("INSERT INTO monitors(id,name) VALUES(1,'Example')").run();
  db.prepare(
    "INSERT INTO services(id,url,category,description) VALUES(1,'https://service.example','Home','')",
  ).run();
  const warnings: unknown[][] = [];
  const log = {
    debug() {},
    info() {},
    warn(...args: unknown[]) {
      warnings.push(args);
    },
    error() {},
  };
  return { notifier: createNotifications(db, createVault(path), log), dir, warnings };
}
afterEach(() => vi.restoreAllMocks());
it('signs the exact test body, keeps the secret on edit, and removes it explicitly', async () => {
  const { notifier, dir } = setup();
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 204, body: '' });
  const secret = 'synthetic-signing-key';
  try {
    const channel = notifier.save({
      name: 'hook',
      ...base,
      type: 'webhook',
      destination: 'https://example.test/hook',
      signingSecret: secret,
    })!;
    expect(JSON.stringify([channel, notifier.list()])).not.toContain(secret);
    notifier.save({ name: 'edited', ...base, type: 'webhook', signingSecret: '' }, channel.id);
    expect(await notifier.test(channel.id)).toBeNull();
    const options = send.mock.calls[0]![2]!;
    const timestamp = options.headers!['X-Homora-Timestamp']!;
    expect(options.headers!['X-Homora-Signature']).toBe(
      `sha256=${createHmac('sha256', secret).update(`${timestamp}.${options.jsonBody}`).digest('hex')}`,
    );
    notifier.save(
      { name: 'edited', ...base, type: 'webhook', clearSigningSecret: true },
      channel.id,
    );
    expect(await notifier.test(channel.id)).toBeNull();
    expect(send.mock.calls[1]![2]!.headers).toBeUndefined();
  } finally {
    await notifier.stop();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('signs retries with fresh timestamps and stores only safe errors', async () => {
  const { notifier, dir, warnings } = setup();
  const secret = 'synthetic-retry-key';
  const send = vi.spyOn(network, 'getAuthorizedResponse').mockRejectedValue(new Error(secret));
  try {
    notifier.save({
      name: 'hook',
      ...base,
      type: 'webhook',
      destination: 'https://example.test/hook',
      signingSecret: secret,
    });
    notifier.publish([service], { 1: down });
    await vi.waitFor(() => expect(send.mock.calls.length).toBeGreaterThanOrEqual(3), {
      timeout: 4000,
    });
    const timestamps = send.mock.calls.map((call) =>
      Number(call[2]!.headers!['X-Homora-Timestamp']),
    );
    expect(timestamps[1]).toBeGreaterThan(timestamps[0]!);
    expect(timestamps[2]).toBeGreaterThan(timestamps[1]!);
    expect(notifier.list()[0]!.lastError).toBe('Delivery failed');
    expect(JSON.stringify(notifier.list())).not.toContain(secret);
    expect(JSON.stringify(warnings)).not.toContain(secret);
  } finally {
    await notifier.stop();
    rmSync(dir, { recursive: true, force: true });
  }
});
