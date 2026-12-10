import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createAlertProducerRegistry } from './alert-producers.js';

it('accepts validated registered transitions atomically, including sources without monitors', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    const registry = createAlertProducerRegistry(db);
    const emit = registry.register('example');
    const loss = {
      sourceId: 'synthetic-source',
      incidentKey: 'episode-1',
      sequence: 1,
      observedAt: '2026-01-01T00:00:00Z',
      kind: 'loss',
      severity: 'warning',
      monitorId: null,
      label: 'Synthetic source',
    };
    expect(() => registry.register('example')).toThrow('already registered');
    expect(() => emit(loss, 1)).toThrow('requires a source transaction');
    db.exec('BEGIN IMMEDIATE');
    expect(() => emit({ ...loss, sequence: -1 }, 1)).toThrow(/sequence/u);
    emit(loss, 1);
    emit(loss, 1);
    emit({ ...loss, kind: 'return', sequence: 2 }, 2);
    db.exec('COMMIT');
    expect(
      db
        .prepare(
          'SELECT event_type AS type,severity,monitor_id AS monitorId,outcome,opening_decision_id AS openingId FROM alert_decisions ORDER BY id',
        )
        .all(),
    ).toEqual([
      {
        type: 'source:example:down',
        severity: 'warning',
        monitorId: null,
        outcome: 'no-channels',
        openingId: null,
      },
      {
        type: 'source:example:up',
        severity: 'warning',
        monitorId: null,
        outcome: 'no-channels',
        openingId: 1,
      },
    ]);
  } finally {
    database.close();
  }
});
