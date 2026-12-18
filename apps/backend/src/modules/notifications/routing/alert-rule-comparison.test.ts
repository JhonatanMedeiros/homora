import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import type { AlertRoutingRule } from '@homora/contracts';
import { createAlertRoutingStore } from './alert-routing-store.js';
import { compareAlertRules } from './alert-rule-comparison.js';

const NOW = Date.parse('2026-12-10T12:00:00Z');
let handle: ReturnType<typeof createDatabase>;
let sqlite: DatabaseSync;

beforeEach(() => {
  handle = createDatabase(':memory:');
  sqlite = getSqliteHandle(handle.db);
  const channel = sqlite.prepare(
    "INSERT INTO notification_channels(id,name,type,secret,created_at) VALUES(?,?,'webhook','x','2026-12-01')",
  );
  channel.run(1, 'Phone');
  channel.run(2, 'Chat');
  sqlite.exec(
    "INSERT INTO monitors(id,name) VALUES(10,'Alpha'),(11,'Beta'); INSERT INTO services(id,url,category,description) VALUES(10,'https://a.test','Home',''),(11,'https://b.test','Home','')",
  );
});
afterEach(() => handle.close());

function decide(
  count: number,
  extra: { monitorId?: number; silenceId?: number | null; eventType?: string } = {},
) {
  const insert = sqlite.prepare(
    "INSERT INTO alert_decisions(event,event_type,severity,monitor_id,rule_id,silence_id,outcome,created_at) VALUES('{}',?,'critical',?,NULL,?,'routed',?)",
  );
  for (let i = 0; i < count; i++)
    insert.run(
      extra.eventType ?? 'incident-opened',
      extra.monitorId ?? 10,
      extra.silenceId ?? null,
      NOW - i * 60_000,
    );
}
const rule = (
  over: Partial<AlertRoutingRule> & Pick<AlertRoutingRule, 'id'>,
): AlertRoutingRule => ({
  priority: over.id,
  enabled: true,
  selector: { monitorIds: [10] },
  action: { kind: 'deliver', channelIds: [1] },
  ...over,
});
const input = () => {
  const { id: _id, ...rest } = rule({ id: 1 });
  return rest;
};
const compare = (draft: AlertRoutingRule[]) => compareAlertRules(sqlite, draft, { now: NOW });

it('shows no change for an unchanged draft', () => {
  const store = createAlertRoutingStore(sqlite);
  const saved = store.save(input())!;
  decide(25);
  const result = compare([saved]);
  expect(result.sample).toMatchObject({ size: 25, sufficient: true });
  expect(result).toMatchObject({
    changed: 0,
    movedChannel: 0,
    newlySuppressed: 0,
    noLongerSuppressed: 0,
  });
});

it('counts events that change channel or are newly suppressed, with channel labels', () => {
  const store = createAlertRoutingStore(sqlite);
  const saved = store.save(input())!;
  decide(20);
  decide(5, { monitorId: 11 });
  const moved = compare([{ ...saved, action: { kind: 'deliver', channelIds: [2] } }]);
  expect(moved).toMatchObject({ changed: 20, movedChannel: 20, newlySuppressed: 0 });
  expect(moved.channels).toEqual([
    { id: 1, label: 'Phone', gained: 0, lost: 20 },
    { id: 2, label: 'Chat', gained: 20, lost: 0 },
  ]);
  const discarded = compare([{ ...saved, action: { kind: 'discard' } }]);
  expect(discarded).toMatchObject({ changed: 20, movedChannel: 0, newlySuppressed: 20 });
  // The unmatched monitor keeps the broadcast to every enabled channel on both sides.
  expect(discarded.examples.every((item) => item.monitorId === 10)).toBe(true);
  const undone = compare([]);
  expect(undone.noLongerSuppressed).toBe(0);
  expect(undone.movedChannel).toBe(20);
});

it('keeps silenced alerts apart and reports grouping differences', () => {
  const store = createAlertRoutingStore(sqlite);
  const saved = store.save(input())!;
  decide(12);
  decide(10, { silenceId: 7 });
  const result = compare([{ ...saved, grouping: { by: 'monitor', windowMs: 60_000 } }]);
  expect(result).toMatchObject({ silenced: 10, groupingChanged: 12, changed: 0 });
});

it('declares too little history instead of reporting zero changes as safe', () => {
  const store = createAlertRoutingStore(sqlite);
  const saved = store.save(input())!;
  expect(compare([saved]).sample).toMatchObject({ size: 0, sufficient: false });
  decide(3);
  expect(compare([saved]).sample).toMatchObject({
    size: 3,
    sufficient: false,
    from: NOW - 120_000,
    to: NOW,
  });
});

it('bounds the sample, ignores old decisions, rejects unknown references and writes nothing', () => {
  const store = createAlertRoutingStore(sqlite);
  const saved = store.save(input())!;
  decide(250);
  sqlite
    .prepare(
      "INSERT INTO alert_decisions(event,event_type,severity,outcome,created_at) VALUES('{}','x','info','routed',?)",
    )
    .run(NOW - 40 * 86_400_000);
  expect(compare([saved]).sample.size).toBe(200);
  expect(() => compare([{ ...saved, action: { kind: 'deliver', channelIds: [99] } }])).toThrow(
    'Missing reference',
  );
  expect(() => compare([{ ...saved, selector: { monitorIds: [999] } }])).toThrow(
    /reference|not found|missing/i,
  );
  const count = (table: string) => sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()!.n;
  const before = [
    'alert_routing_rules',
    'alert_decisions',
    'alert_delivery_jobs',
    'alert_groups',
    'alert_follow_ups',
  ].map((table) => count(table));
  compare([{ ...saved, action: { kind: 'discard' } }]);
  expect(
    [
      'alert_routing_rules',
      'alert_decisions',
      'alert_delivery_jobs',
      'alert_groups',
      'alert_follow_ups',
    ].map((table) => count(table)),
  ).toEqual(before);
  expect(sqlite.prepare('SELECT last_sent_at FROM notification_channels WHERE id=1').get()).toEqual(
    { last_sent_at: null },
  );
});
