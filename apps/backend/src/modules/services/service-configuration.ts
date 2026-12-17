import { createHash } from 'node:crypto';
import { createConfigurationTransfer } from './service-configuration-transfer.js';
import type { DatabaseSync } from 'node:sqlite';
import { createServiceStore } from './service-store.js';
import { parseHostLink, type HostLink } from '@homora/shared';
import { hasInventoryDomain } from '@homora/integrations';
import { createServiceLinkConfiguration } from './service-link-configuration.js';
import { createServiceGroupConfiguration } from './service-group-configuration.js';
import { createServiceCardConfiguration, HostLinkError } from './service-card-configuration.js';
import { heartbeatTransferNames, importHeartbeats } from '../monitoring/index.js';

export { HostLinkError } from './service-card-configuration.js';
export { ServiceLinkError } from './service-link-configuration.js';
export type { ServiceChange } from './service-card-configuration.js';

const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

/** Owns service-card and group invariants, ordering, and configuration versioning. */
export function createServiceConfiguration(sqlite: DatabaseSync) {
  // Inside an open transaction (a proposal dry run) the work uses a savepoint instead.
  const transaction = <T>(work: () => T): T => {
    const nested = sqlite.isTransaction;
    sqlite.exec(nested ? 'SAVEPOINT configuration' : 'BEGIN IMMEDIATE');
    try {
      const result = work();
      sqlite.exec(nested ? 'RELEASE configuration' : 'COMMIT');
      return result;
    } catch (error) {
      sqlite.exec(nested ? 'ROLLBACK TO configuration; RELEASE configuration' : 'ROLLBACK');
      throw error;
    }
  };
  const store = createServiceStore(sqlite);
  const selectServices = store.list;
  const selectService = store.find;
  /** Links by card id. A link whose connection was deleted (or a partial row) counts as absent. */
  const selectHosts = () => {
    const hosts = new Map<number, HostLink>();
    for (const { id, ...row } of store.hostRows()) {
      const link = parseHostLink(row);
      if (link) hosts.set(id, link);
    }
    return hosts;
  };
  const selectExternal = store.externalIds;
  /** Stores ids only, after checking the connection. Pass null to unlink. */
  const writeHost = (id: number, host: HostLink | null) => {
    if (host) {
      const type = store.connectionType(host.connectionId);
      if (!type || !hasInventoryDomain(type, 'hosts')) throw new HostLinkError();
    }
    store.writeHost(id, host);
  };
  const writeExternal = store.writeExternal;
  const nextServicePosition = store.nextPosition;

  store.ensureVersion();
  const bumpVersion = store.bumpVersion;
  const groupConfiguration = createServiceGroupConfiguration(sqlite, { transaction, bumpVersion });
  const { selectGroups, ensureGroup, pageIdByName, pageOfGroup, pageForNewService } =
    groupConfiguration;
  const { createGroup, setGroupColumns, renameGroup, deleteGroup, reorderGroups } =
    groupConfiguration;

  const linkConfiguration = createServiceLinkConfiguration(sqlite, { transaction });
  const { selectLinks, selectServiceLinks, writeLinks } = linkConfiguration;

  const transferOperations = createConfigurationTransfer({
    sqlite,
    heartbeatTransfer: {
      names: () => heartbeatTransferNames(sqlite),
      import: (items, plan, now) => importHeartbeats(sqlite, items, plan, now),
    },
    transaction,
    selectServices,
    selectGroups,
    ensureGroup,
    nextServicePosition,
    bumpVersion,
    version: store.version,
    selectLinks,
    writeLinks,
    ensureType: linkConfiguration.ensureType,
  });
  const serviceCardOperations = createServiceCardConfiguration({
    sqlite,
    transaction,
    selectService,
    selectHosts,
    writeHost,
    writeExternal,
    nextServicePosition,
    ensureGroup,
    pageForNewService,
    bumpVersion,
    writeLinks,
    selectServiceLinks,
  });

  return {
    /**
     * Instance-wide initial value of `allowPrivate` for services created in the web UI. It is only
     * a default: stored services never change with it, and imports, discovery and proposals do not
     * read it.
     */
    /** For writers that change what an import preview depends on, so older previews go stale. */
    touchVersion: bumpVersion,
    newServicesAllowPrivate: store.newServicesAllowPrivate,
    setNewServicesAllowPrivate: store.setNewServicesAllowPrivate,
    listServices() {
      const hosts = selectHosts();
      const external = selectExternal();
      const links = selectLinks();
      return selectServices().map((row) =>
        Object.assign({}, row, {
          allowPrivate: Boolean(row.allowPrivate),
          checkInsecure: Boolean(row.checkInsecure),
          host: hosts.get(row.id) ?? null,
          hostExternal: external.has(row.id) && !hosts.has(row.id),
          links: links.get(row.id) ?? [],
        }),
      );
    },
    listLinkTypes: linkConfiguration.listTypes,
    createLinkType: linkConfiguration.createType,
    updateLinkType: linkConfiguration.updateType,
    removeLinkType: linkConfiguration.removeType,
    /** Card-to-guest links by card id, for impact and suggestions. */
    listHosts: selectHosts,
    listMcpServices() {
      const links = selectLinks();
      return sqlite
        .prepare(
          `SELECT s.id,s.name,s.url,s.category,s.description,
             (SELECT p.name FROM pages p WHERE p.id=COALESCE(g.page_id,(SELECT id FROM pages ORDER BY position,id LIMIT 1))) AS page
           FROM service_cards s LEFT JOIN service_groups g ON g.name=s.category ORDER BY s.category,s.name`,
        )
        .all()
        .map((row) => Object.assign({}, row, { links: links.get(Number(row.id)) ?? [] }));
    },
    /** One card's extra addresses in order, as the review and MCP read paths show them. */
    listServiceLinks(serviceId: number) {
      return selectServiceLinks(serviceId);
    },
    findService: selectService,
    findAlias: store.findAlias,
    nextServicePosition,
    listGroups: selectGroups,
    pageIdByName,
    pageOfGroup,
    listPages: store.listPages,
    pageExists: store.pageExists,
    /** Fails like applying would, so a proposal is refused up front rather than at review. */
    checkNewServicePage: pageForNewService,
    version: store.version,
    configHash() {
      return hash(
        selectServices('id').map(({ checkUrl, checkInsecure, ...service }) =>
          Object.assign(
            {},
            service,
            checkUrl ? { checkUrl } : {},
            checkInsecure ? { checkInsecure: true } : {},
          ),
        ),
      );
    },
    transaction,
    ...serviceCardOperations,
    ...transferOperations,
    createGroup,
    setGroupColumns,
    renameGroup,
    deleteGroup,
    reorderGroups,
  };
}
