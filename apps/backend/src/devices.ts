import { createHash, randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  DEVICE_LIMIT,
  type Availability,
  type Device,
  type DeviceServiceStatus,
  type DeviceStatus,
  type IssuedDevice,
  type ServiceStatus,
} from '@homora/shared';

const TOKEN_PREFIX = 'hmd_';
/** How often the last use is written, so that polling apps do not write on every request. */
const LAST_USED_RESOLUTION_MS = 60_000;
const ORDER: Record<Availability, number> = { unavailable: 0, unknown: 1, available: 2 };

const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export class DeviceLimitError extends Error {}

/** Owns the read-only credentials of the phone and watch apps. */
export function createDeviceStore(sqlite: DatabaseSync, now: () => number = Date.now) {
  const columns = 'id,name,created_at AS createdAt,last_used_at AS lastUsedAt';
  return {
    list(): Device[] {
      return sqlite
        .prepare(`SELECT ${columns} FROM device_tokens ORDER BY created_at DESC,id`)
        .all() as Device[];
    },
    issue(name: string): IssuedDevice {
      const { n } = sqlite.prepare('SELECT COUNT(*) AS n FROM device_tokens').get() as {
        n: number;
      };
      if (n >= DEVICE_LIMIT) throw new DeviceLimitError();
      const id = randomBytes(16).toString('hex');
      const token = `${TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`;
      const createdAt = now();
      sqlite
        .prepare('INSERT INTO device_tokens(id,name,token_hash,created_at) VALUES(?,?,?,?)')
        .run(id, name, hash(token), createdAt);
      return { id, name, createdAt, lastUsedAt: null, token };
    },
    authenticate(token: string): boolean {
      if (!token.startsWith(TOKEN_PREFIX) || token.length > 128) return false;
      const row = sqlite
        .prepare('SELECT id,last_used_at AS lastUsedAt FROM device_tokens WHERE token_hash=?')
        .get(hash(token)) as { id: string; lastUsedAt: number | null } | undefined;
      if (!row) return false;
      const at = now();
      if (row.lastUsedAt === null || at - row.lastUsedAt >= LAST_USED_RESOLUTION_MS)
        sqlite.prepare('UPDATE device_tokens SET last_used_at=? WHERE id=?').run(at, row.id);
      return true;
    },
    revoke(id: string): boolean {
      return sqlite.prepare('DELETE FROM device_tokens WHERE id=?').run(id).changes > 0;
    },
  };
}

/**
 * The status a device may read: names and state only. Addresses, check settings and failure
 * details stay on the server.
 */
export function deviceStatus(
  services: readonly { id: number; name: string }[],
  states: Record<number, ServiceStatus>,
  incidents: Record<number, { startedAt: string | number }>,
  now: number = Date.now(),
): DeviceStatus {
  const rows = services
    .map((service): DeviceServiceStatus => {
      const state = states[service.id];
      const status = state?.status ?? 'unknown';
      const incident = status === 'unavailable' ? incidents[service.id] : undefined;
      return {
        id: service.id,
        name: service.name,
        status,
        maintenance: state?.reason === 'maintenance',
        lastCheckedAt: state?.lastAttempt ?? null,
        downSince: incident ? new Date(incident.startedAt).toISOString() : null,
        latencyMs: status === 'available' ? (state?.latencyMs ?? null) : null,
      };
    })
    // `map` returned a new array, so sorting it in place changes nothing else.
    // oxlint-disable-next-line unicorn/no-array-sort
    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.name.localeCompare(b.name));
  const count = (status: Availability) => rows.filter((row) => row.status === status).length;
  return {
    version: 1,
    generatedAt: new Date(now).toISOString(),
    summary: {
      total: rows.length,
      online: count('available'),
      offline: count('unavailable'),
      unknown: count('unknown'),
    },
    services: rows,
  };
}
