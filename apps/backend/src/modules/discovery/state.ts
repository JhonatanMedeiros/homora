import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  DOCKER_STATE_MAX_CONTAINERS,
  DOCKER_STATE_MAX_NAME,
  dockerHealthStates,
  dockerRunStates,
  readDockerContainers,
  summarizeDockerState,
  type DockerSourceStatus,
  type DockerStateReading,
  type DockerStateSnapshot,
} from '@homora/widgets';
import { z } from 'zod';
import { and, asc, eq } from 'drizzle-orm';
import { appSettings, dockerPushSources, dockerPushState, syncDatabase } from '@homora/db';
import type { DockerSource } from './local.js';
import { PUSH_FRESHNESS_MS } from './push.js';

export const LOCAL_STATE_CACHE_MS = 30_000;
const LOCAL_SETTING = 'docker_state_local';

export const pushStateSchema = z
  .object({
    version: z.literal(1),
    truncated: z.boolean(),
    incomplete: z.boolean(),
    containers: z
      .array(
        z
          .object({
            id: z.string().regex(/^[a-f0-9]{64}$/),
            name: z.string().min(1).max(DOCKER_STATE_MAX_NAME),
            state: z.enum(dockerRunStates),
            health: z.enum(dockerHealthStates).optional(),
          })
          .strict()
          // Health belongs to running containers, and each of them states it.
          .refine((item) => (item.state === 'running') === (item.health !== undefined)),
      )
      .max(DOCKER_STATE_MAX_CONTAINERS)
      .refine((items) => new Set(items.map((item) => item.id)).size === items.length),
  })
  .strict();

type Actor = { id: string; ipAddress: string };
type Local = { snapshot: DockerStateSnapshot | null; readAt: number };

/**
 * Opt-in, read-only container state (ADR 0036): the local source is read on demand, remote agents
 * push theirs. Only the latest reading is kept, and nothing is read or stored while a source is off.
 */
export function createDockerState(
  sqlite: DatabaseSync,
  source: DockerSource | undefined,
  now: () => number = Date.now,
) {
  let cached: Local | undefined;
  let pending: Promise<Local> | undefined;
  // Turning the local source off or on discards a read that was already in flight.
  let generation = 0;

  const record = (actor: Actor | undefined, enabled: boolean, target: string) => {
    if (actor)
      sqlite
        .prepare(
          'INSERT INTO audit_events(actor,action,result,created_at,detail,ip_address) VALUES(?,?,?,?,?,?)',
        )
        .run(
          actor.id,
          enabled ? 'docker-state-enable' : 'docker-state-disable',
          'ok',
          now(),
          target,
          actor.ipAddress.slice(0, 64),
        );
  };
  const transaction = <T>(run: () => T): T => {
    sqlite.exec('BEGIN IMMEDIATE');
    try {
      const result = run();
      sqlite.exec('COMMIT');
      return result;
    } catch (error) {
      sqlite.exec('ROLLBACK');
      throw error;
    }
  };
  const db = syncDatabase(sqlite);
  const localConfigured = () => source?.listAll !== undefined;
  const localEnabled = () =>
    localConfigured() &&
    db
      .select({ value: appSettings.value })
      .from(appSettings)
      .where(eq(appSettings.key, LOCAL_SETTING))
      .get()?.value === 'true';

  function readLocal(): Promise<Local> {
    if (cached && now() - cached.readAt < LOCAL_STATE_CACHE_MS) return Promise.resolve(cached);
    if (pending) return pending;
    const started = generation;
    const request = (async () => {
      let snapshot: DockerStateSnapshot | null = null;
      try {
        snapshot = readDockerContainers(await source!.listAll!());
      } catch {
        // Every failure means the same here: the state is unknown. It is cached like a success.
      }
      const result = { snapshot, readAt: now() };
      if (started === generation) cached = result;
      return result;
    })().finally(() => {
      if (pending === request) pending = undefined;
    });
    pending = request;
    return request;
  }

  const remoteRows = () =>
    db
      .select({
        id: dockerPushSources.id,
        name: dockerPushSources.name,
        receivedAt: dockerPushState.receivedAt,
        payload: dockerPushState.payload,
      })
      .from(dockerPushState)
      .innerJoin(dockerPushSources, eq(dockerPushSources.id, dockerPushState.sourceId))
      .where(eq(dockerPushSources.revoked, false))
      .orderBy(asc(dockerPushSources.name))
      .all();

  function stored(payload: string | null): DockerStateSnapshot | null {
    if (payload === null) return null;
    try {
      const parsed = pushStateSchema.safeParse(JSON.parse(payload));
      if (!parsed.success) return null;
      const { containers, truncated, incomplete } = parsed.data;
      return { containers, truncated, incomplete };
    } catch {
      // A stored reading that is not valid JSON counts as no reading.
      return null;
    }
  }

  return {
    settings() {
      return {
        local: { configured: localConfigured(), enabled: localEnabled() },
        sources: remoteRows().map((row) => ({ id: row.id, receivedAt: row.receivedAt })),
      };
    },
    setLocal(enabled: boolean, actor?: Actor) {
      if (enabled && !localConfigured()) return false;
      transaction(() => {
        sqlite
          .prepare(
            'INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
          )
          .run(LOCAL_SETTING, String(enabled));
        record(actor, enabled, 'local');
      });
      generation += 1;
      cached = undefined;
      pending = undefined;
      return true;
    },
    setRemote(id: string, enabled: boolean, actor?: Actor) {
      return transaction(() => {
        if (!sqlite.prepare('SELECT 1 FROM docker_push_sources WHERE id=? AND revoked=0').get(id))
          return false;
        const result = sqlite
          .prepare(
            enabled
              ? 'INSERT INTO docker_push_state(source_id) VALUES(?) ON CONFLICT(source_id) DO NOTHING'
              : 'DELETE FROM docker_push_state WHERE source_id=?',
          )
          .run(id);
        if (result.changes === 1) record(actor, enabled, id);
        return true;
      });
    },
    ingest(token: string, input: unknown) {
      if (!/^[a-f0-9]{64}$/.test(token)) return 'unauthorized' as const;
      const hash = createHash('sha256').update(token).digest('hex');
      return transaction(() => {
        const found = db
          .select({ id: dockerPushSources.id })
          .from(dockerPushSources)
          .where(and(eq(dockerPushSources.tokenHash, hash), eq(dockerPushSources.revoked, false)))
          .get();
        if (!found) return 'unauthorized' as const;
        if (!sqlite.prepare('SELECT 1 FROM docker_push_state WHERE source_id=?').get(found.id))
          return 'disabled' as const;
        const parsed = pushStateSchema.safeParse(input);
        if (!parsed.success) return 'invalid' as const;
        sqlite
          .prepare('UPDATE docker_push_state SET payload=?,received_at=? WHERE source_id=?')
          .run(JSON.stringify(parsed.data), now(), found.id);
        return 'ok' as const;
      });
    },
    /** An empty name is the local source. */
    async read(name: string, limit: number): Promise<DockerStateReading> {
      let status: DockerSourceStatus;
      let readAt: number | null = null;
      let snapshot: DockerStateSnapshot | null = null;
      if (name === '') {
        if (localEnabled()) {
          const result = await readLocal();
          // It may have been turned off while Docker was answering.
          if (localEnabled()) {
            snapshot = result.snapshot;
            readAt = snapshot ? result.readAt : null;
            status = snapshot ? 'current' : 'unavailable';
          } else {
            status = 'disabled';
          }
        } else {
          status = 'disabled';
        }
      } else {
        const row = remoteRows().find((item) => item.name === name);
        if (row) {
          snapshot = stored(row.payload);
          readAt = snapshot ? row.receivedAt : null;
          if (!snapshot || readAt === null) status = 'never-received';
          else status = now() - readAt > PUSH_FRESHNESS_MS ? 'stale' : 'current';
        } else {
          const exists = sqlite
            .prepare('SELECT 1 FROM docker_push_sources WHERE name=? AND revoked=0')
            .get(name);
          status = exists ? 'disabled' : 'missing';
        }
      }
      return {
        generatedAt: now(),
        source: { name, status, readAt },
        sources: [...(localEnabled() ? [''] : []), ...remoteRows().map((row) => row.name)],
        ...summarizeDockerState(snapshot, status === 'current', limit),
      };
    },
  };
}
