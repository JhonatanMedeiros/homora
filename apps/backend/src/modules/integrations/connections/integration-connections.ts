import { eq } from 'drizzle-orm';
import { createDatabase, getSqliteHandle, integrationInstances } from '@homora/db';
import { createVault, hasSealedValues } from '../../../core/vault.js';
import { migrateLegacyConnections, isHiddenLegacyConnection } from '../legacy-integrations.js';
import { deleteConnectionRow } from './delete-connection.js';
import { createObservationCache, IntegrationInvalidatedError } from '../observation-cache.js';
import { integrationRegistry } from '../integration-registry.js';
import { createIntegrationWidgets } from '../integration-widgets.js';
import { createConnectionTransports } from './connection-transports.js';
import type { SpeedtestHistoryQuery } from '@homora/integrations/backend';
import {
  parseConnectionData,
  prepareConnection,
  publicConnection,
  readConnectionCredentials,
  testFailureReason,
  type ConnectionData,
  type ConnectionInput,
  type Credentials,
} from './integration-connection-config.js';

type Db = ReturnType<typeof createDatabase>['db'];
type Vault = ReturnType<typeof createVault>;
type Row = typeof integrationInstances.$inferSelect;
const BACKOFF_MIN_MS = 60_000;
const BACKOFF_MAX_MS = 900_000;
/** Changes whenever what a connection points at or authenticates with changes. */
const revisionOf = (row: Row) =>
  JSON.stringify([row.type, row.publicConfig, row.secretRef, row.certificateRef]);

export function createIntegrationConnections(
  db: Db,
  vault?: Vault,
  clock: () => number = Date.now,
  onConnectionChanged: (id: number) => void = () => {},
) {
  /**
   * An integration may request a pause after an error. Automatic reads then stop for at least
   * 60 s, or the requested delay when longer (at most 15 min), and fail without touching the
   * network. In memory, per
   * connection, cleared when the connection is edited or a read succeeds. It never stores a
   * success: this is the one deliberate exception to "retry on every request".
   */
  const backoffs = new Map<number, number>();
  const transports = createConnectionTransports(clock);
  async function guarded<T>(row: Row, run: () => Promise<T>, bypass = false): Promise<T> {
    const retryDelaySeconds = integrationRegistry.get(row.type)?.retryDelaySeconds;
    if (!retryDelaySeconds) return run();
    const until = backoffs.get(row.id);
    if (!bypass && until !== undefined && until > clock())
      throw new Error('Integration temporarily unavailable.');
    try {
      const result = await run();
      backoffs.delete(row.id);
      return result;
    } catch (error) {
      const retryDelay = retryDelaySeconds(error);
      if (retryDelay !== null) {
        const wait = Math.min(BACKOFF_MAX_MS, Math.max(BACKOFF_MIN_MS, retryDelay * 1000));
        backoffs.set(row.id, clock() + wait);
      }
      throw error;
    }
  }
  const migrateLegacy = () => migrateLegacyConnections(db, vault);
  const caches = new Map<number, ReturnType<typeof createObservationCache<unknown>>>();
  const addressCaches = new Map<number, ReturnType<typeof createObservationCache<unknown>>>();
  const inventoryCaches = new Map<number, ReturnType<typeof createObservationCache<unknown>>>();
  const cacheFor = (id: number) => {
    let cache = caches.get(id);
    if (!cache) {
      cache = createObservationCache<unknown>(30_000);
      caches.set(id, cache);
    }
    return cache;
  };
  async function find(id: number) {
    return (await db.select().from(integrationInstances).where(eq(integrationInstances.id, id)))[0];
  }
  function prepareAdapter(
    type: string,
    data: ConnectionData,
    keys: Credentials,
    detail = false,
    id?: number,
    revision?: string,
  ) {
    const context = transports.context(type, data, keys, id, revision);
    return detail
      ? integrationRegistry.prepareInventory(type, context)
      : integrationRegistry.prepare(type, context);
  }
  const parseData = parseConnectionData;
  const publicRow = publicConnection;
  const credentials = (row: Row) => readConnectionCredentials(row, vault);
  const prepare = (input: ConnectionInput, current?: Row, saved: Credentials = {}) =>
    prepareConnection(input, current, saved, (type, data, keys) =>
      prepareAdapter(type, data, keys),
    );

  async function save(input: ConnectionInput, current?: Row) {
    if (!vault) throw new Error('Cofre indisponível.');
    const saved = current ? credentials(current) : {};
    const value = prepare(input, current, saved);
    const hasSecret = Boolean(value.keys.secret);
    const hasCa = Boolean(value.keys.ca);
    const secretRef =
      hasSecret || hasCa
        ? vault.seal(JSON.stringify(value.keys), !hasSealedValues(getSqliteHandle(db)))
        : null;
    const values = {
      type: value.type,
      name: value.name,
      publicConfig: JSON.stringify(value.data),
      secretRef,
      certificateRef: hasSecret && hasCa ? 'both' : hasSecret ? 'secret' : hasCa ? 'ca' : null,
      // A changed connection has not been tested yet.
      lastTestAt: null,
      lastTestResult: null,
    };
    const [result] = current
      ? await db
          .update(integrationInstances)
          .set(values)
          .where(eq(integrationInstances.id, current.id))
          .returning()
      : await db.insert(integrationInstances).values(values).returning();
    if (current) {
      cacheFor(current.id).invalidate();
      inventoryCaches.get(current.id)?.invalidate();
      addressCaches.get(current.id)?.invalidate();
      backoffs.delete(current.id);
      transports.forget(current.id);
    }
    onConnectionChanged(result.id);
    return publicRow(result);
  }
  async function collect(id: number, bypass = false) {
    const row = await find(id);
    if (!row) return null;
    const data = parseData(row);
    const keys = credentials(row);
    const revision = revisionOf(row);
    return guarded(
      row,
      () => prepareAdapter(row.type, data, keys, false, row.id, revision)(),
      bypass,
    );
  }

  const widgets = createIntegrationWidgets(db, find, migrateLegacy);

  function invalidateConnection(id: number) {
    caches.get(id)?.invalidate();
    inventoryCaches.get(id)?.invalidate();
    addressCaches.get(id)?.invalidate();
    caches.delete(id);
    backoffs.delete(id);
    transports.forget(id);
    inventoryCaches.delete(id);
    addressCaches.delete(id);
    onConnectionChanged(id);
  }

  /** The session and backoff are shared with the other reads of the connection; no cache. */
  async function uncached<T>(
    id: number,
    hook: (
      registration: NonNullable<ReturnType<typeof integrationRegistry.get>>,
    ) => ((context: ReturnType<typeof transports.context>) => () => Promise<T>) | undefined,
  ) {
    const row = await find(id);
    const registration = row && integrationRegistry.get(row.type);
    const prepareRead = registration && hook(registration);
    if (!row || !prepareRead) return null;
    // A paused connection is not asked, and the pause does not replace the reason it started.
    if ((backoffs.get(row.id) ?? 0) > clock()) return null;
    const revision = revisionOf(row);
    const context = transports.context(
      row.type,
      parseData(row),
      credentials(row),
      row.id,
      revision,
    );
    const reading = await guarded(row, () => prepareRead(context)());
    const latest = await find(id);
    if (!latest || revisionOf(latest) !== revision) throw new IntegrationInvalidatedError();
    return reading;
  }
  const networkClients = (id: number) =>
    uncached(id, (registration) => registration.prepareNetworkClients);
  /**
   * One sample of a connection's interface counters, stamped when the read began. Comparing two is
   * the caller's job (`compareNetworkCounters`); nothing is stored here.
   */
  async function networkCounters(id: number) {
    const observedAt = clock();
    const reading = await uncached(id, (registration) => registration.prepareNetworkCounters);
    return reading && { observedAt, ...reading };
  }

  /**
   * One page of past speed tests. Null when the connection is missing and 'unsupported-history' when
   * its type has none; a paused connection fails like its other reads.
   */
  async function speedtestHistory(id: number, query: SpeedtestHistoryQuery) {
    const row = await find(id);
    if (!row) return null;
    if (!integrationRegistry.get(row.type)?.prepareSpeedtestHistory)
      return 'unsupported-history' as const;
    const page = await uncached(id, (registration) => {
      const prepareHistory = registration.prepareSpeedtestHistory;
      return prepareHistory && ((context) => () => prepareHistory(context)(query));
    });
    if (!page) throw new Error('Integration temporarily unavailable.');
    return page;
  }

  return {
    invalidateConnection,
    networkClients,
    networkCounters,
    speedtestHistory,
    /** Whether this version can read interface counters from a kind of connection. */
    collectsNetworkCounters: (type: string) =>
      integrationRegistry.get(type)?.prepareNetworkCounters !== undefined,
    /** Whether this version can collect individual clients from a kind of connection. */
    collectsNetworkClients: (type: string) =>
      integrationRegistry.get(type)?.prepareNetworkClients !== undefined,
    migrateLegacy,
    ...widgets,
    async listConnections() {
      migrateLegacy();
      return (await db.select().from(integrationInstances))
        .filter((row) => !isHiddenLegacyConnection(row))
        .map((row) => publicRow(row));
    },
    /**
     * Connections inventory suggestions can read: host inventories and monitoring hubs that list
     * their systems. Decided by what an integration declares, not by which one it is.
     */
    async suggestionSources() {
      const listed = await this.listConnections();
      return listed.flatMap((connection) => {
        const registration = integrationRegistry.get(connection.type);
        const kind =
          registration?.inventoryDomain === 'hosts'
            ? ('hosts' as const)
            : registration?.prepareSystems
              ? ('systems' as const)
              : null;
        return kind
          ? [{ id: connection.id, name: connection.name, provider: connection.type, kind }]
          : [];
      });
    },
    createConnection(input: ConnectionInput) {
      migrateLegacy();
      return save(input);
    },
    async updateConnection(id: number, input: ConnectionInput) {
      migrateLegacy();
      const current = await find(id);
      return current ? save(input, current) : null;
    },
    async deleteConnection(id: number) {
      migrateLegacy();
      const sqlite = getSqliteHandle(db);
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const result = deleteConnectionRow(sqlite, id);
        sqlite.exec('COMMIT');
        if (result === 'deleted') invalidateConnection(id);
        return result;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
    async connectionData(id: number, refresh = false) {
      migrateLegacy();
      const row = await find(id);
      if (!row) return null;
      return cacheFor(id).collect(async () => {
        const data = await collect(id);
        if (data === null) throw new Error('Integration not found.');
        return data;
      }, refresh);
    },
    async widgetQuery(id: number, operation: string, params: unknown) {
      migrateLegacy();
      const row = await find(id);
      if (!row) return null;
      const data = parseData(row);
      const keys = credentials(row);
      const revision = revisionOf(row);
      const query = integrationRegistry.prepareWidgetQuery(
        row.type,
        transports.context(row.type, data, keys, row.id, revision),
      );
      const result = await guarded(row, () => query(operation, params));
      const latest = await find(id);
      if (!latest || revisionOf(latest) !== revision) throw new IntegrationInvalidatedError();
      return result;
    },
    /**
     * Names and ids of nodes and guests, cached for 30 s like the summary. Returns null when the
     * connection is missing and 'unsupported-inventory' when it cannot provide host inventory.
     */
    async inventoryData(id: number, refresh = false) {
      migrateLegacy();
      const row = await find(id);
      if (!row) return null;
      if (integrationRegistry.get(row.type)?.inventoryDomain !== 'hosts')
        return 'unsupported-inventory' as const;
      let cache = inventoryCaches.get(id);
      if (!cache) {
        cache = createObservationCache<unknown>(30_000);
        inventoryCaches.set(id, cache);
      }
      return cache.collect(
        () => prepareAdapter(row.type, parseData(row), credentials(row), true)(),
        refresh,
      );
    },
    /**
     * Every system of a monitoring hub, cached for 30 s. Returns null when the connection is missing
     * and 'unsupported-inventory' when it cannot list systems. Authenticated callers only.
     */
    async systemsData(id: number) {
      migrateLegacy();
      const row = await find(id);
      if (!row) return null;
      if (!integrationRegistry.get(row.type)?.prepareSystems)
        return 'unsupported-inventory' as const;
      let cache = inventoryCaches.get(id);
      if (!cache) {
        cache = createObservationCache<unknown>(30_000);
        inventoryCaches.set(id, cache);
      }
      const revision = JSON.stringify([row.publicConfig, row.secretRef, row.certificateRef]);
      return cache.collect(() =>
        guarded(row, () =>
          integrationRegistry.prepareSystems(
            row.type,
            transports.context(row.type, parseData(row), credentials(row), row.id, revision),
          )(),
        ),
      );
    },
    /**
     * Applications and services with names, IDs and addresses, cached for 30 s like the summary.
     * Returns null when the connection is missing and 'unsupported-inventory' for
     * other types. Authenticated callers only; never part of MCP or the public status page.
     */
    async resourcesData(id: number, refresh = false) {
      migrateLegacy();
      const row = await find(id);
      if (!row) return null;
      if (integrationRegistry.get(row.type)?.inventoryDomain !== 'resources')
        return 'unsupported-inventory' as const;
      let cache = inventoryCaches.get(id);
      if (!cache) {
        cache = createObservationCache<unknown>(30_000);
        inventoryCaches.set(id, cache);
      }
      return cache.collect(
        () =>
          guarded(row, () => prepareAdapter(row.type, parseData(row), credentials(row), true)()),
        refresh,
      );
    },
    /**
     * Static and guest-agent addresses of the given guests (suggestion evidence), cached 5 min per
     * connection. Same audience as the inventory: authenticated callers only.
     */
    async addressData(id: number, guests: readonly unknown[]) {
      migrateLegacy();
      const row = await find(id);
      if (!row || !integrationRegistry.get(row.type)?.prepareAddresses) return null;
      let cache = addressCaches.get(id);
      if (!cache) {
        cache = createObservationCache<unknown>(300_000);
        addressCaches.set(id, cache);
      }
      const data = parseData(row);
      const keys = credentials(row);
      const context = transports.addressContext(data, keys);
      return cache.collect(() => integrationRegistry.prepareAddresses(row.type, context)(guests));
    },
    async testConnection(id: number) {
      migrateLegacy();
      const row = await find(id);
      if (!row) return false;
      const record = (lastTestResult: string) =>
        db
          .update(integrationInstances)
          .set({ lastTestAt: clock(), lastTestResult })
          .where(eq(integrationInstances.id, id));
      try {
        // The explicit test ignores a backoff but still records a new one.
        await collect(id, true);
      } catch (error) {
        await record(testFailureReason(error));
        throw error;
      }
      await record('ok');
      return true;
    },
    /** Probe without changing persisted test metadata, shared backoff, or session caches. */
    async testConnectionReadOnly(id: number) {
      const row = await find(id);
      if (!row) return false;
      await prepareAdapter(row.type, parseData(row), credentials(row))();
      return true;
    },
  };
}
