import { createDatabase, getSqliteHandle } from '@homora/db';
import { ConnectivityReferenceError } from '@homora/shared';
import { describe, expect, it } from 'vitest';
import { createProbeStore } from './probes.js';

const database = () => {
  const opened = createDatabase(':memory:');
  const sqlite = getSqliteHandle(opened.db);
  return { sqlite, store: createProbeStore(sqlite), close: opened.close };
};

describe('probe connectivity references', () => {
  it('stores the flag, keeps it when an edit omits it, and clears it explicitly', () => {
    const { store, close } = database();
    try {
      const created = store.create({
        name: 'WAN',
        address: 'http://wan.example',
        connectivityReference: true,
      });
      expect(created.connectivityReference).toBe(true);
      expect(
        store.create({ name: 'DNS', address: 'http://dns.example' }).connectivityReference,
      ).toBe(false);
      expect(
        store.update(created.id, { name: 'Internet', address: 'http://wan.example' })
          ?.connectivityReference,
      ).toBe(true);
      expect(
        store.update(created.id, {
          name: 'Internet',
          address: 'http://wan.example',
          connectivityReference: false,
        })?.connectivityReference,
      ).toBe(false);
    } finally {
      close();
    }
  });

  it('refuses the flag for an agent-fed probe and for a card', () => {
    const { sqlite, store, close } = database();
    try {
      sqlite.exec(
        "INSERT INTO docker_push_sources(id,name,token_hash,created_at) VALUES('s','NAS','hash',1)",
      );
      const probe = store.create({ name: 'NAS web', address: 'http://nas.example' });
      sqlite
        .prepare('INSERT INTO agent_monitors(monitor_id,source_id,key) VALUES(?,?,?)')
        .run(probe.id, 's', 'nas-web');
      expect(() =>
        store.update(probe.id, { name: 'Renamed', connectivityReference: true }),
      ).toThrow(ConnectivityReferenceError);
      expect(store.get(probe.id)).toMatchObject({ name: 'NAS web', connectivityReference: false });
      sqlite.prepare('UPDATE monitors SET connectivity_reference=1 WHERE id=?').run(probe.id);
      expect(store.update(probe.id, { name: 'Renamed' })).toMatchObject({
        name: 'Renamed',
        connectivityReference: true,
      });
      expect(
        store.update(probe.id, { name: 'Cleared', connectivityReference: false }),
      ).toMatchObject({ name: 'Cleared', connectivityReference: false });

      sqlite.exec(
        "INSERT INTO monitors(id,name) VALUES(50,'Card'); INSERT INTO services(id,url,category,description) VALUES(50,'http://card.example','Apps','');",
      );
      expect(
        store.update(50, {
          name: 'Card',
          address: 'http://card.example',
          connectivityReference: true,
        }),
      ).toBeNull();
      expect(
        sqlite
          .prepare('SELECT connectivity_reference AS reference FROM monitors WHERE id=50')
          .get(),
      ).toEqual({ reference: 0 });
    } finally {
      close();
    }
  });
});
