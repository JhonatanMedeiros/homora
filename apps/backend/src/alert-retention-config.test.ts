import { expect, it } from 'vitest';
import { createDatabase } from '@homora/db';
import { loadConfig } from './config.js';
import { createApp } from './app.js';
import { createTestSession } from './test-support/test-auth.js';

it('validates retention configuration and reports the effective policy through the authenticated API', async () => {
  expect(loadConfig({}).alertRetention).toEqual({ maxAgeMs: 90 * 86400000, maxEntries: 10000 });
  const policy = loadConfig({
    HOMORA_ALERT_HISTORY_DAYS: '14',
    HOMORA_ALERT_HISTORY_ENTRIES: '500',
  }).alertRetention;
  expect(policy).toEqual({ maxAgeMs: 14 * 86400000, maxEntries: 500 });
  for (const value of ['-1', '0', '1.5', 'abc', '3651'])
    expect(() => loadConfig({ HOMORA_ALERT_HISTORY_DAYS: value })).toThrow(
      'HOMORA_ALERT_HISTORY_DAYS',
    );
  for (const value of ['99', '1000001', '1e3'])
    expect(() => loadConfig({ HOMORA_ALERT_HISTORY_ENTRIES: value })).toThrow(
      'HOMORA_ALERT_HISTORY_ENTRIES',
    );
  const database = createDatabase(':memory:');
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth, undefined, [], undefined, {
    alertRetention: policy,
  });
  try {
    expect(
      (await app.inject({ method: 'GET', url: '/api/alerts/deliveries/retention' })).statusCode,
    ).toBe(401);
    const response = await app.inject({
      method: 'GET',
      url: '/api/alerts/deliveries/retention',
      headers: { cookie },
    });
    expect(response.json()).toMatchObject({ ...policy, removed: 0 });
  } finally {
    await app.close();
    database.close();
  }
});
