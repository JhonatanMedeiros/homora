import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from './index.js';
import {
  LATER_MIGRATIONS,
  UNDO_DEVICES,
  UNDO_EVENTS,
  UNDO_DEVICE_TYPE,
  UNDO_LINK_DATES,
  UNDO_TOPOLOGY,
  UNDO_TRAFFIC,
  UNDO_HOUSE,
  UNDO_LATER,
} from './appearance-migrations.test-support.js';
import { INVENTORY_TABLES, UNDO_INVENTORY } from './inventory-rollback.js';

let directory: string;
let path: string;

/** A populated database as the previous release leaves it. */
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'homora-inventory-upgrade-'));
  path = join(directory, 'test.sqlite');
  const first = createDatabase(path);
  getSqliteHandle(first.db).exec(`
    INSERT INTO monitors(id,name,check_url) VALUES(100,'Media','https://media.example.test');
    INSERT INTO services(id,url,category,description) VALUES(100,'https://media.example.test/','Lab','Card');
    INSERT INTO integration_instances(id,type,name,public_config)
      VALUES(7,'proxmox','Cluster','{"url":"https://pve.example.test"}');
    UPDATE services SET host_connection_id=7,host_node='node-a',host_vmid=100,host_type='qemu'
      WHERE id=100;
    INSERT INTO app_settings(key,value) VALUES('public_status_enabled','true');
    INSERT INTO agent_identities(id,name,token_hash,scopes,created_at)
      VALUES('a','Agent','hash','["services:read","hosts:read"]',1);
    ALTER TABLE monitors DROP COLUMN connectivity_reference;
    ${UNDO_LATER}
    ${UNDO_INVENTORY}
    DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT ${3 + LATER_MIGRATIONS});
  `);
  first.close();
});
afterEach(() => rmSync(directory, { recursive: true, force: true }));

function preserved(db: ReturnType<typeof getSqliteHandle>) {
  expect(db.prepare('SELECT name,check_url FROM monitors').get()).toEqual({
    name: 'Media',
    check_url: 'https://media.example.test',
  });
  expect(db.prepare('SELECT host_node,host_vmid,host_type FROM services').get()).toEqual({
    host_node: 'node-a',
    host_vmid: 100,
    host_type: 'qemu',
  });
  expect(db.prepare('SELECT name,public_config FROM integration_instances').get()).toEqual({
    name: 'Cluster',
    public_config: '{"url":"https://pve.example.test"}',
  });
  expect(
    db.prepare("SELECT value FROM app_settings WHERE key='public_status_enabled'").get(),
  ).toEqual({ value: 'true' });
  // An existing token gains nothing.
  expect(db.prepare('SELECT scopes FROM agent_identities').get()).toEqual({
    scopes: '["services:read","hosts:read"]',
  });
  expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
}

it('adds an empty inventory with starter categories and converts nothing that exists', () => {
  const upgraded = createDatabase(path);
  const db = getSqliteHandle(upgraded.db);
  expect(upgraded.migrations.appliedNow).toBe(3 + LATER_MIGRATIONS);
  preserved(db);
  expect(db.prepare('SELECT connectivity_reference FROM monitors').get()).toEqual({
    connectivity_reference: 0,
  });
  for (const table of INVENTORY_TABLES)
    expect(db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get(), table).toEqual({
      n: table === 'inventory_categories' ? 8 : 0,
    });
  upgraded.close();
});

it('rolls the whole migration back when a part of it fails', () => {
  const broken = new DatabaseSync(path);
  // Created after most of the other tables, so the earlier statements have to be undone.
  broken.exec('CREATE TABLE inventory_tariffs (id INTEGER)');
  broken.close();
  expect(() => createDatabase(path)).toThrow(/inventory_tariffs/u);
  const after = new DatabaseSync(path);
  preserved(after);
  expect(
    after
      .prepare(
        "SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name LIKE 'inventory\\_%' ESCAPE '\\'",
      )
      .get(),
  ).toEqual({ n: 1 });
  after.close();
});

it('never reuses the row id of a deleted asset and keeps history names', () => {
  const database = createDatabase(path);
  const db = getSqliteHandle(database.db);
  db.exec(`
    INSERT INTO inventory_assets(id,uid,kind,category_id,name,created_at,updated_at)
      VALUES(1,'nas','equipment',1,'NAS',0,0),(2,'disk','component',6,'Disk',0,0);
    INSERT INTO inventory_installations(component_id,component_name,host_id,host_name,installed_on,created_at)
      VALUES(2,'Disk',1,'NAS','2026-01-01',0);
    INSERT INTO inventory_monitor_links(asset_id,monitor_id,is_primary) VALUES(1,100,1);
    DELETE FROM inventory_assets WHERE id=1;
    DELETE FROM monitors WHERE id=100;
  `);
  expect(db.prepare('SELECT host_id,host_name FROM inventory_installations').get()).toEqual({
    host_id: null,
    host_name: 'NAS',
  });
  expect(db.prepare('SELECT COUNT(*) AS n FROM inventory_monitor_links').get()).toEqual({ n: 0 });
  db.exec(`DELETE FROM inventory_assets;
    INSERT INTO inventory_assets(uid,kind,category_id,name,created_at,updated_at)
      VALUES('next','equipment',1,'Next',0,0)`);
  expect(db.prepare('SELECT id FROM inventory_assets').get()).toEqual({ id: 3 });
  database.close();
});

it('opens a stoppage from ended_on for each record already out of use, and invents no restoration', () => {
  const other = join(directory, 'stoppages.sqlite');
  const first = createDatabase(other);
  getSqliteHandle(first.db).exec(`
    INSERT INTO inventory_assets(id,uid,kind,category_id,name,lifecycle,archived_at,ended_on,created_at,updated_at)
      VALUES(1,'old','equipment',1,'Old NAS','retired',NULL,'2026-03-01',10,50),
            (2,'gone','equipment',1,'Gone','active',70,'2026-02-10',20,70),
            (3,'live','equipment',1,'Live','active',NULL,NULL,30,90);
    ${UNDO_DEVICES}
    DROP TABLE inventory_stoppages;
    DROP TABLE device_review_tokens;
    DROP INDEX monitors_public_slug_unique;
    ALTER TABLE monitors DROP COLUMN public_slug;
    ALTER TABLE monitors DROP COLUMN connectivity_reference;
    DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 13);
  `);
  first.close();
  const upgraded = createDatabase(other);
  const db = getSqliteHandle(upgraded.db);
  expect(upgraded.migrations.appliedNow).toBe(13);
  expect(
    db
      .prepare(
        'SELECT asset_id,stopped_on,restored_on,created_at FROM inventory_stoppages ORDER BY asset_id',
      )
      .all(),
  ).toEqual([
    { asset_id: 1, stopped_on: '2026-03-01', restored_on: null, created_at: 50 },
    { asset_id: 2, stopped_on: '2026-02-10', restored_on: null, created_at: 70 },
  ]);
  expect(db.prepare('SELECT ended_on FROM inventory_assets ORDER BY id').all()).toEqual([
    { ended_on: '2026-03-01' },
    { ended_on: '2026-02-10' },
    { ended_on: null },
  ]);
  expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  upgraded.close();
});

it('adds the network device tables to a filled inventory without changing its records', () => {
  const other = join(directory, 'devices.sqlite');
  const first = createDatabase(other);
  getSqliteHandle(first.db).exec(`
    INSERT INTO integration_instances(id,type,name) VALUES(7,'omada','Controller');
    INSERT INTO inventory_assets(id,uid,kind,category_id,name,notes,version,created_at,updated_at)
      VALUES(1,'nas','equipment',1,'Office NAS','Kept',3,10,50);
    INSERT INTO inventory_networks(id,uid,name,created_at,updated_at) VALUES(1,'home','Home',1,1);
    INSERT INTO inventory_subnets(id,uid,network_id,name,cidr,created_at,updated_at)
      VALUES(1,'lan',1,'LAN','192.0.2.0/24',1,1);
    INSERT INTO inventory_addresses(id,uid,network_id,subnet_id,address,address_key,asset_id,status,created_at,updated_at)
      VALUES(1,'a',1,1,'192.0.2.10','4:000000000000000000000000c000020a',1,'assigned',1,1);
    ${UNDO_DEVICES}
    DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 10);
  `);
  first.close();
  const upgraded = createDatabase(other);
  const db = getSqliteHandle(upgraded.db);
  expect(upgraded.migrations.appliedNow).toBe(10);
  expect(db.prepare('SELECT name,notes,version FROM inventory_assets').all()).toEqual([
    { name: 'Office NAS', notes: 'Kept', version: 3 },
  ]);
  expect(db.prepare('SELECT address,asset_id FROM inventory_addresses').all()).toEqual([
    { address: '192.0.2.10', asset_id: 1 },
  ]);
  // Nothing becomes a network device and no connection starts collecting.
  for (const table of [
    'inventory_devices',
    'inventory_device_sources',
    'inventory_device_sightings',
  ])
    expect(db.prepare(`SELECT count(*) AS n FROM ${table}`).get(), table).toEqual({ n: 0 });
  expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  upgraded.close();
});

it('adds the Wi-Fi columns to kept readings without changing them or the consent', () => {
  const other = join(directory, 'collection.sqlite');
  const first = createDatabase(other);
  getSqliteHandle(first.db).exec(`
    INSERT INTO integration_instances(id,type,name) VALUES(7,'omada','Controller');
    INSERT INTO inventory_device_sources(connection_id,individual,generation,consented_at)
      VALUES(7,1,3,100);
    INSERT INTO inventory_device_sightings(id,connection_id,generation,external_id,mac,hostname,link_type,presence,first_seen_at,last_seen_at,valid_until)
      VALUES(1,7,3,'00:00:5e:00:53:01','00:00:5e:00:53:01','phone','wifi',1,10,20,30);
    ${UNDO_TRAFFIC}
    ALTER TABLE inventory_device_sightings DROP COLUMN access_point_key;
    ALTER TABLE inventory_device_sightings DROP COLUMN access_point_name;
    ALTER TABLE inventory_device_sightings DROP COLUMN band;
    ALTER TABLE inventory_device_sightings DROP COLUMN signal_dbm;
    ALTER TABLE inventory_device_sightings DROP COLUMN signal_percent;
    ALTER TABLE inventory_device_sources DROP COLUMN collection;
    ALTER TABLE inventory_device_sightings DROP COLUMN unlinked_at;
    DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 9);
  `);
  first.close();
  const upgraded = createDatabase(other);
  const db = getSqliteHandle(upgraded.db);
  expect(upgraded.migrations.appliedNow).toBe(9);
  expect(db.prepare('SELECT * FROM inventory_device_sources').all()).toEqual([
    { connection_id: 7, individual: 1, generation: 3, consented_at: 100, collection: null },
  ]);
  expect(
    db
      .prepare(
        'SELECT hostname,last_seen_at,access_point_key,access_point_name,band,signal_dbm,signal_percent FROM inventory_device_sightings',
      )
      .all(),
  ).toEqual([
    {
      hostname: 'phone',
      last_seen_at: 20,
      access_point_key: null,
      access_point_name: null,
      band: null,
      signal_dbm: null,
      signal_percent: null,
    },
  ]);
  expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  upgraded.close();
});

it('adds the moment of unlinking without dating the readings already waiting', () => {
  const other = join(directory, 'unlinked.sqlite');
  const first = createDatabase(other);
  getSqliteHandle(first.db).exec(`
    INSERT INTO integration_instances(id,type,name) VALUES(7,'omada','Controller');
    INSERT INTO inventory_device_sightings(id,connection_id,generation,external_id,hostname,presence,first_seen_at,last_seen_at,valid_until,ended_at)
      VALUES(1,7,1,'a','ended',1,10,20,30,40),(2,7,1,'a','waiting',1,20,20,30,NULL);
    ${UNDO_TRAFFIC}
    ALTER TABLE inventory_device_sightings DROP COLUMN unlinked_at;
    DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 8);
  `);
  first.close();
  const upgraded = createDatabase(other);
  const db = getSqliteHandle(upgraded.db);
  expect(upgraded.migrations.appliedNow).toBe(8);
  expect(
    db
      .prepare(
        'SELECT hostname,last_seen_at,ended_at,unlinked_at FROM inventory_device_sightings ORDER BY id',
      )
      .all(),
  ).toEqual([
    { hostname: 'ended', last_seen_at: 20, ended_at: 40, unlinked_at: null },
    { hostname: 'waiting', last_seen_at: 20, ended_at: null, unlinked_at: null },
  ]);
  expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  upgraded.close();
});

it('adds the traffic tables to a database with devices and consent without changing them', () => {
  const other = join(directory, 'traffic.sqlite');
  const first = createDatabase(other);
  getSqliteHandle(first.db).exec(`
    INSERT INTO integration_instances(id,type,name) VALUES(7,'openwrt','Router');
    INSERT INTO inventory_device_sources(connection_id,individual,generation,consented_at,collection)
      VALUES(7,1,3,100,'{}');
    INSERT INTO inventory_device_sightings(id,connection_id,generation,external_id,hostname,presence,band,first_seen_at,last_seen_at,valid_until)
      VALUES(1,7,3,'a','phone',1,'5',10,20,30);
    ${UNDO_TRAFFIC}
    DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 7);
  `);
  first.close();
  const upgraded = createDatabase(other);
  const db = getSqliteHandle(upgraded.db);
  expect(upgraded.migrations.appliedNow).toBe(7);
  expect(db.prepare('SELECT * FROM inventory_device_sources').all()).toEqual([
    { connection_id: 7, individual: 1, generation: 3, consented_at: 100, collection: '{}' },
  ]);
  expect(
    db.prepare('SELECT hostname,band,last_seen_at FROM inventory_device_sightings').all(),
  ).toEqual([{ hostname: 'phone', band: '5', last_seen_at: 20 }]);
  // Nothing starts recording on an upgrade.
  for (const table of [
    'network_traffic_sources',
    'network_traffic_buckets',
    'network_client_counters',
    'network_client_traffic',
  ])
    expect(db.prepare(`SELECT count(*) AS n FROM ${table}`).get(), table).toEqual({ n: 0 });
  expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  upgraded.close();
});

it('adds the network change tables without changing devices, consent or traffic', () => {
  const other = join(directory, 'events.sqlite');
  const first = createDatabase(other);
  getSqliteHandle(first.db).exec(`
    INSERT INTO integration_instances(id,type,name) VALUES(7,'omada','Controller');
    INSERT INTO inventory_device_sources(connection_id,individual,generation,consented_at,collection)
      VALUES(7,1,3,100,'{}');
    INSERT INTO inventory_device_sightings(id,connection_id,generation,external_id,hostname,presence,first_seen_at,last_seen_at,valid_until)
      VALUES(1,7,3,'a','phone',1,10,20,30);
    INSERT INTO network_client_traffic(sighting_id,start_at,download_bytes,upload_bytes,covered_ms)
      VALUES(1,0,5,6,7);
    ${UNDO_EVENTS}
    DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 6);
  `);
  first.close();
  const upgraded = createDatabase(other);
  const db = getSqliteHandle(upgraded.db);
  expect(upgraded.migrations.appliedNow).toBe(6);
  expect(db.prepare('SELECT * FROM inventory_device_sources').all()).toEqual([
    { connection_id: 7, individual: 1, generation: 3, consented_at: 100, collection: '{}' },
  ]);
  expect(db.prepare('SELECT hostname,last_seen_at FROM inventory_device_sightings').all()).toEqual([
    { hostname: 'phone', last_seen_at: 20 },
  ]);
  expect(db.prepare('SELECT download_bytes FROM network_client_traffic').all()).toEqual([
    { download_bytes: 5 },
  ]);
  // No history is invented from what was already held.
  for (const table of ['network_events', 'network_event_states', 'network_source_periods'])
    expect(db.prepare(`SELECT count(*) AS n FROM ${table}`).get(), table).toEqual({ n: 0 });
  expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  upgraded.close();
});

it('adds the topology links to a database with devices and a plan without changing them', () => {
  const other = join(directory, 'topology.sqlite');
  const first = createDatabase(other);
  getSqliteHandle(first.db).exec(`
    INSERT INTO integration_instances(id,type,name) VALUES(7,'omada','Controller');
    INSERT INTO inventory_assets(id,uid,kind,category_id,name,created_at,updated_at)
      SELECT 1,'synthetic-nas','equipment',id,'NAS',1,1 FROM inventory_categories WHERE key='nas';
    INSERT INTO inventory_assets(id,uid,kind,category_id,name,created_at,updated_at)
      SELECT 2,'synthetic-host','equipment',id,'Host',1,1 FROM inventory_categories WHERE key='server';
    INSERT INTO inventory_devices(asset_id,origin,host_id,created_at,updated_at)
      VALUES(1,'device',2,1,5);
    INSERT INTO network_events(connection_id,kind,present,at,since,last_at)
      VALUES(7,'ap-online',1,10,9,10);
    ${UNDO_TOPOLOGY}
    DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 5);
  `);
  first.close();
  const upgraded = createDatabase(other);
  const db = getSqliteHandle(upgraded.db);
  expect(upgraded.migrations.appliedNow).toBe(5);
  expect(db.prepare('SELECT asset_id,host_id,updated_at FROM inventory_devices').all()).toEqual([
    { asset_id: 1, host_id: 2, updated_at: 5 },
  ]);
  expect(db.prepare('SELECT kind,at FROM network_events').all()).toEqual([
    { kind: 'ap-online', at: 10 },
  ]);
  // No link is invented from what was already recorded.
  expect(db.prepare('SELECT count(*) AS n FROM inventory_topology_links').get()).toEqual({ n: 0 });
  const insert = (columns: string, values: string) => () =>
    db.exec(`INSERT INTO inventory_topology_links(${columns}) VALUES(${values})`);
  // Exactly one target, never the record itself, and no interval that ends before it began.
  expect(insert('asset_id,created_at', '1,1')).toThrow(/target/u);
  expect(insert('asset_id,peer_asset_id,medium,created_at', "1,1,'cable',1")).toThrow(/self/u);
  expect(insert('asset_id,peer_asset_id,medium,created_at,ended_at', "1,2,'cable',5,4")).toThrow(
    /order/u,
  );
  insert('asset_id,peer_asset_id,medium,created_at', "1,2,'cable',1")();
  expect(insert('asset_id,peer_asset_id,medium,created_at', "1,2,'cable',2")).toThrow(/UNIQUE/u);
  // Deleting the connection or the record takes its links.
  db.exec('DELETE FROM inventory_assets WHERE id=2');
  expect(db.prepare('SELECT count(*) AS n FROM inventory_topology_links').get()).toEqual({ n: 0 });
  expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  upgraded.close();
});

it('dates no existing link or host when the dates arrive, and changes nothing else', () => {
  const other = join(directory, 'link-dates.sqlite');
  const first = createDatabase(other);
  getSqliteHandle(first.db).exec(`
    INSERT INTO monitors(id,name,check_url) VALUES(100,'Media','https://media.example.test');
    INSERT INTO inventory_assets(id,uid,kind,category_id,name,created_at,updated_at)
      SELECT 1,'synthetic-nas','equipment',id,'NAS',1,1 FROM inventory_categories WHERE key='nas';
    INSERT INTO inventory_assets(id,uid,kind,category_id,name,created_at,updated_at)
      SELECT 2,'synthetic-host','equipment',id,'Host',1,1 FROM inventory_categories WHERE key='server';
    INSERT INTO inventory_devices(asset_id,origin,host_id,created_at,updated_at)
      VALUES(1,'device',2,1,5);
    INSERT INTO inventory_monitor_links(asset_id,monitor_id,is_primary) VALUES(1,100,1);
    ${UNDO_LINK_DATES}
    DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 4);
  `);
  first.close();
  const upgraded = createDatabase(other);
  const db = getSqliteHandle(upgraded.db);
  expect(upgraded.migrations.appliedNow).toBe(4);
  expect(db.prepare('SELECT * FROM inventory_monitor_links').all()).toEqual([
    { asset_id: 1, monitor_id: 100, is_primary: 1, linked_at: null, primary_since: null },
  ]);
  expect(
    db.prepare('SELECT asset_id,host_id,host_since,updated_at FROM inventory_devices').all(),
  ).toEqual([{ asset_id: 1, host_id: 2, host_since: null, updated_at: 5 }]);
  expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  upgraded.close();
});

/** The topology table as the migration that created it left it. */
const PREVIOUS_TOPOLOGY = readFileSync(
  new URL('../migrations/0078_stale_zaran.sql', import.meta.url),
  'utf8',
).replaceAll('--> statement-breakpoint', '');

it('adds the internet entry to existing topology links without changing any of them', () => {
  const other = join(directory, 'internet-entry.sqlite');
  const first = createDatabase(other);
  getSqliteHandle(first.db).exec(`
    INSERT INTO integration_instances(id,type,name) VALUES(7,'omada','Controller');
    INSERT INTO inventory_assets(id,uid,kind,category_id,name,created_at,updated_at)
      SELECT 1,'synthetic-nas','equipment',id,'NAS',1,1 FROM inventory_categories WHERE key='nas';
    INSERT INTO inventory_assets(id,uid,kind,category_id,name,created_at,updated_at)
      SELECT 2,'synthetic-host','equipment',id,'Host',1,1 FROM inventory_categories WHERE key='server';
    INSERT INTO inventory_networks(id,uid,name,created_at,updated_at) VALUES(3,'synthetic-net','Home',1,1);
    INSERT INTO inventory_vlans(id,uid,network_id,tag,name,created_at,updated_at)
      VALUES(4,'synthetic-vlan',3,20,'Lab',1,1);
    DROP TABLE inventory_topology_links;
    ${PREVIOUS_TOPOLOGY}
    INSERT INTO inventory_topology_links(id,asset_id,peer_asset_id,medium,label,created_at,ended_at)
      VALUES(5,1,2,'cable','port 2',10,20);
    INSERT INTO inventory_topology_links(id,asset_id,vlan_id,created_at) VALUES(6,1,4,30);
    INSERT INTO inventory_topology_links(id,asset_id,connection_id,access_point_key,created_at)
      VALUES(8,2,7,'synthetic-point',40);
    ${UNDO_DEVICE_TYPE}
    DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 3);
  `);
  first.close();
  const upgraded = createDatabase(other);
  const db = getSqliteHandle(upgraded.db);
  expect(upgraded.migrations.appliedNow).toBe(3);
  expect(db.prepare('SELECT * FROM inventory_topology_links ORDER BY id').all()).toMatchObject([
    { id: 5, asset_id: 1, peer_asset_id: 2, medium: 'cable', label: 'port 2', ended_at: 20 },
    { id: 6, asset_id: 1, vlan_id: 4, created_at: 30, ended_at: null },
    { id: 8, asset_id: 2, connection_id: 7, access_point_key: 'synthetic-point' },
  ]);
  // No record is said to be where the internet enters until a person says so.
  expect(
    db
      .prepare('SELECT DISTINCT internet, typeof(internet) AS t FROM inventory_topology_links')
      .all(),
  ).toEqual([{ internet: 0, t: 'integer' }]);
  const insert = (columns: string, values: string) => () =>
    db.exec(`INSERT INTO inventory_topology_links(${columns}) VALUES(${values})`);
  insert('asset_id,internet,created_at', '1,1,50')();
  expect(insert('asset_id,internet,created_at', '1,1,60')).toThrow(/UNIQUE/u);
  expect(insert('asset_id,internet,peer_asset_id,medium,created_at', "2,1,1,'cable',60")).toThrow(
    /target/u,
  );
  expect(insert('asset_id,internet,medium,created_at', "2,1,'cable',60")).toThrow(/medium/u);
  // Ids are not reused after the rebuild, and the earlier indexes still hold.
  expect(db.prepare('SELECT max(id) AS id FROM inventory_topology_links').get()).toEqual({ id: 9 });
  expect(insert('asset_id,vlan_id,created_at', '1,4,70')).toThrow(/UNIQUE/u);
  db.exec('DELETE FROM inventory_assets WHERE id=1');
  expect(db.prepare('SELECT id FROM inventory_topology_links').all()).toEqual([{ id: 8 }]);
  expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  upgraded.close();
});

it('adds the stated device type without changing a device or guessing one', () => {
  const other = join(directory, 'device-type.sqlite');
  const first = createDatabase(other);
  getSqliteHandle(first.db).exec(`
    INSERT INTO inventory_assets(id,uid,kind,category_id,name,created_at,updated_at)
      SELECT 1,'synthetic-phone','equipment',id,'Synthetic phone',1,1
      FROM inventory_categories WHERE key='network';
    INSERT INTO inventory_devices(asset_id,origin,icon,tags,link_type,macs,created_at,updated_at)
      VALUES(1,'device','lucide:box','["home"]','wifi','[]',1,5);
    ${UNDO_DEVICE_TYPE}
    DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 2);
  `);
  first.close();
  const upgraded = createDatabase(other);
  const db = getSqliteHandle(upgraded.db);
  expect(upgraded.migrations.appliedNow).toBe(2);
  expect(
    db
      .prepare(
        'SELECT asset_id,origin,icon,tags,link_type,device_type,updated_at FROM inventory_devices',
      )
      .all(),
  ).toEqual([
    {
      asset_id: 1,
      origin: 'device',
      icon: 'lucide:box',
      tags: '["home"]',
      link_type: 'wifi',
      device_type: null,
      updated_at: 5,
    },
  ]);
  expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  upgraded.close();
});

it('adds the house plan beside an inventory in use, without changing it or drawing anything', () => {
  const other = join(directory, 'house.sqlite');
  const first = createDatabase(other);
  getSqliteHandle(first.db).exec(`
    INSERT INTO inventory_locations(id,uid,name,note,version,created_at,updated_at)
      VALUES(3,'synthetic-room','Synthetic room','kept',4,1,2);
    INSERT INTO inventory_assets(id,uid,kind,category_id,name,location_id,created_at,updated_at)
      SELECT 1,'synthetic-ap','equipment',id,'Synthetic access point',3,1,5
      FROM inventory_categories WHERE key='network';
    INSERT INTO inventory_devices(asset_id,origin,device_type,created_at,updated_at)
      VALUES(1,'device','access-point',1,6);
    ${UNDO_HOUSE}
    DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 1);
  `);
  first.close();
  const upgraded = createDatabase(other);
  const db = getSqliteHandle(upgraded.db);
  expect(upgraded.migrations.appliedNow).toBe(1);
  expect(db.prepare('SELECT name,note,version,updated_at FROM inventory_locations').all()).toEqual([
    { name: 'Synthetic room', note: 'kept', version: 4, updated_at: 2 },
  ]);
  expect(db.prepare('SELECT name,location_id,updated_at FROM inventory_assets').all()).toEqual([
    { name: 'Synthetic access point', location_id: 3, updated_at: 5 },
  ]);
  expect(db.prepare('SELECT device_type,updated_at FROM inventory_devices').all()).toEqual([
    { device_type: 'access-point', updated_at: 6 },
  ]);
  for (const table of ['', '_floors', '_rooms', '_walls', '_access_points'])
    expect(db.prepare(`SELECT COUNT(*) AS n FROM inventory_house${table}`).get()).toEqual({ n: 0 });
  db.exec(`
    INSERT INTO inventory_house(id,version,updated_at) VALUES(1,1,1);
    INSERT INTO inventory_house_floors(id,uid,name,position) VALUES(1,'ground','Ground',0),(2,'upper','Upper',1);
    INSERT INTO inventory_house_rooms(floor_id,room_id,location_id,name,x,y,width,height,position)
      VALUES(1,'r1',3,'Synthetic room',0.5,0,3,2.5,0);
    INSERT INTO inventory_house_walls(floor_id,room_a,room_b,material) VALUES(1,'r1','r2','open');
    INSERT INTO inventory_house_access_points(asset_id,floor_id,x,y) VALUES(1,1,1.25,1);
  `);
  // One record is on one floor, and there is one plan.
  expect(() =>
    db.exec('INSERT INTO inventory_house_access_points(asset_id,floor_id,x,y) VALUES(1,2,0,0)'),
  ).toThrow(/UNIQUE/u);
  expect(() => db.exec('INSERT INTO inventory_house(id,version,updated_at) VALUES(2,1,1)')).toThrow(
    /inventory_house_single/u,
  );
  // Removing a location keeps the room; deleting a record takes its access point off the plan.
  db.exec('DELETE FROM inventory_locations WHERE id=3');
  expect(db.prepare('SELECT location_id,name,x FROM inventory_house_rooms').all()).toEqual([
    { location_id: null, name: 'Synthetic room', x: 0.5 },
  ]);
  db.exec('DELETE FROM inventory_assets WHERE id=1');
  expect(db.prepare('SELECT COUNT(*) AS n FROM inventory_house_access_points').get()).toEqual({
    n: 0,
  });
  db.exec('DELETE FROM inventory_house_floors WHERE id=1');
  expect(db.prepare('SELECT COUNT(*) AS n FROM inventory_house_rooms').get()).toEqual({ n: 0 });
  expect(db.prepare('SELECT COUNT(*) AS n FROM inventory_house_walls').get()).toEqual({ n: 0 });
  expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  upgraded.close();
});
