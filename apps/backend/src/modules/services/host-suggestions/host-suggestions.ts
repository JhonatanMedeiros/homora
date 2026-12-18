import { isIP } from 'node:net';
import { noopLog, type Log } from '../../../core/logger.js';
import type { DatabaseSync } from 'node:sqlite';
import { hostSuggestionDismissals, syncDatabase } from '@homora/db';
import type { SuggestionEvidence, SuggestionEvidenceOrigin } from '@homora/contracts';
import {
  SERVICE_LINKS_MAX,
  linkLabel,
  type HostLink,
  type Service,
  type ServiceLink,
} from '@homora/shared';
import {
  hasInventoryDomain,
  type HostGuestAddresses,
  type HostInventoryData,
  type GuestType,
} from '@homora/integrations';
import { authorizeDestination } from '../../../core/network/index.js';

/** Independent kinds of evidence. A name match is deliberately not one of them. */
export type EvidenceKind = 'config-address' | 'guest-agent' | 'docker-source';
/** Where a matched address was read: the card URL, or one extra link. */
export type AddressOrigin = SuggestionEvidenceOrigin;
export type Evidence = SuggestionEvidence;
export type Strength = 'strong' | 'medium';

export type GuestFacts = {
  connectionId: number;
  node: string;
  vmid: number;
  type: GuestType;
  name: string;
  status: string;
  config: string[];
  agent: string[];
  /** Cards that the user-associated Docker discovery source reports on this guest (decision 3). */
  dockerServiceIds?: number[];
};
export type Candidate = {
  host: HostLink;
  name: string;
  status: string;
  strength: Strength;
  evidence: Evidence[];
  /** Another guest has the same number of independent signals for this card. */
  ambiguous: boolean;
};
export type CardSuggestion = {
  serviceId: number;
  /** Ranked best first. Empty means "not enough evidence": only manual linking is offered. */
  candidates: Candidate[];
};

const key = (host: { connectionId: number; vmid: number; type: string }) =>
  `${host.connectionId}:${host.type}:${host.vmid}`;

/**
 * Pure ranking. A candidate needs at least one independent signal: Strong when two or more
 * different kinds agree, Medium for one. Names never count. When several guests tie for the
 * best signal count the card is ambiguous and each tied candidate is flagged (and a tied
 * Strong is reduced to Medium), because conflicting evidence must not look conclusive.
 */
export function rankSuggestions(
  cards: readonly {
    id: number;
    addresses: readonly { address: string; origin: AddressOrigin }[];
  }[],
  guests: readonly GuestFacts[],
  dismissed: ReadonlySet<string> = new Set(),
): CardSuggestion[] {
  return cards.map((card) => {
    const candidates: Candidate[] = [];
    for (const guest of guests) {
      const host = {
        connectionId: guest.connectionId,
        node: guest.node,
        vmid: guest.vmid,
        type: guest.type,
      };
      if (dismissed.has(`${card.id}:${key(host)}`)) continue;
      const evidence: Evidence[] = [];
      const config = card.addresses.find((item) => guest.config.includes(item.address));
      if (config)
        evidence.push({ kind: 'config-address', address: config.address, origin: config.origin });
      const agent = card.addresses.find((item) => guest.agent.includes(item.address));
      if (agent)
        evidence.push({ kind: 'guest-agent', address: agent.address, origin: agent.origin });
      if (guest.dockerServiceIds?.includes(card.id)) evidence.push({ kind: 'docker-source' });
      if (evidence.length === 0) continue;
      candidates.push({
        host,
        name: guest.name,
        status: guest.status,
        strength: evidence.length >= 2 ? 'strong' : 'medium',
        evidence,
        ambiguous: false,
      });
    }
    candidates.sort((a, b) => b.evidence.length - a.evidence.length || a.host.vmid - b.host.vmid);
    const best = candidates[0]?.evidence.length ?? 0;
    const tied = candidates.filter((candidate) => candidate.evidence.length === best);
    if (tied.length > 1)
      for (const candidate of tied) {
        candidate.ambiguous = true;
        candidate.strength = 'medium';
      }
    return { serviceId: card.id, candidates };
  });
}

/** Plain English for proposals, which are read by people and agents without the web locale. */
function originPhrase(origin: AddressOrigin | undefined): string {
  if (origin?.kind === 'url') return ' from the primary URL';
  if (origin?.kind === 'link') return ` from the link "${origin.label}"`;
  return '';
}

export function describeEvidence(evidence: Evidence): string {
  const where = originPhrase(evidence.origin);
  if (evidence.kind === 'config-address')
    return `The service address ${evidence.address}${where} is configured on the guest.`;
  if (evidence.kind === 'guest-agent')
    return `The service address ${evidence.address}${where} is reported by the guest agent.`;
  return 'A Docker discovery source tied to this guest reports a matching container.';
}

type Resolver = (hostname: string) => Promise<{ address: string; family: number }[]>;
type Connections = {
  listConnections(): Promise<{ id: number; type: string; name: string }[]>;
  inventoryData(id: number, refresh?: boolean): Promise<unknown>;
  addressData(id: number, guests: readonly unknown[]): Promise<unknown>;
};

type CardSource = Pick<Service, 'url' | 'allowPrivate'> & {
  links?: readonly Pick<ServiceLink, 'name' | 'url' | 'type'>[] | null;
};
type ResolvedAddress = { address: string; origin: AddressOrigin };
/** Keeps a link label inside the suggestion contract. */
const LINK_LABEL_MAX = 300;

function parsedHost(value: string): { url: URL; host: string } | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  const host = url.hostname.replaceAll(/^\[|\]$/g, '').toLowerCase();
  return host ? { url, host } : null;
}

/**
 * Resolves one hostname through the outbound policy and remembers the result for this call.
 * The cache key includes `allowPrivate` because the same name can be allowed on one card and
 * blocked on another.
 */
function lookupAddress(
  url: URL,
  host: string,
  allowPrivate: boolean,
  resolver: Resolver | undefined,
  cache: Map<string, Promise<string | null>>,
): Promise<string | null> {
  const cacheKey = `${allowPrivate ? '1' : '0'}:${host}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;
  const pending = authorizeDestination(url.href, { origins: [url.origin], allowPrivate }, resolver)
    .then((result) => result.address.address.toLowerCase())
    .catch(() => null);
  cache.set(cacheKey, pending);
  return pending;
}

/**
 * An IP literal is used as written and does not consult `allowPrivate`. A hostname is resolved
 * only through the shared outbound policy; a block or a failed lookup is no signal, never an error.
 */
async function readAddress(
  value: string,
  allowPrivate: boolean,
  resolver: Resolver | undefined,
  cache: Map<string, Promise<string | null>>,
): Promise<string | null> {
  const parsed = parsedHost(value);
  if (!parsed) return null;
  if (isIP(parsed.host)) return parsed.host;
  return lookupAddress(parsed.url, parsed.host, allowPrivate, resolver, cache);
}

/**
 * Addresses of the primary URL and of each extra link, deduplicated. The primary URL wins when
 * both name the same address. A bad link is skipped; the other addresses still count. At most
 * `SERVICE_LINKS_MAX` links are read. Pass one cache into every card of a single listing so a
 * repeated hostname is resolved once.
 */
export async function cardAddresses(
  service: CardSource,
  resolver?: Resolver,
  cache: Map<string, Promise<string | null>> = new Map(),
): Promise<ResolvedAddress[]> {
  const allowPrivate = service.allowPrivate === true;
  const links = Array.isArray(service.links) ? service.links.slice(0, SERVICE_LINKS_MAX) : [];
  // Start every lookup before awaiting, so a repeated hostname shares one resolution.
  const [primary, fromLinks] = await Promise.all([
    readAddress(service.url, allowPrivate, resolver, cache),
    Promise.all(
      links.map(async (link) => {
        try {
          const label = linkLabel(link).trim().slice(0, LINK_LABEL_MAX);
          const address = await readAddress(link.url, allowPrivate, resolver, cache);
          return address
            ? { address, origin: { kind: 'link' as const, label: label || 'link' } }
            : null;
        } catch {
          // An old or malformed link is ignored. The card's other addresses still count.
          return null;
        }
      }),
    ),
  ]);
  const found: ResolvedAddress[] = [];
  const seen = new Set<string>();
  const remember = (item: ResolvedAddress | null) => {
    if (!item || seen.has(item.address)) return;
    seen.add(item.address);
    found.push(item);
  };
  // The primary URL is recorded first, so it wins when a link repeats its address.
  if (primary) remember({ address: primary, origin: { kind: 'url' } });
  for (const item of fromLinks) remember(item);
  return found;
}

/** Orchestrates inventory, addresses, dismissals and the pure ranking. Read-only toward external systems. */
export function createHostSuggestions(options: {
  sqlite: DatabaseSync;
  connections: Connections;
  listServices: () => Pick<
    Service,
    'id' | 'url' | 'allowPrivate' | 'name' | 'hostExternal' | 'links'
  >[];
  listHosts: () => Map<number, HostLink>;
  resolver?: Resolver;
  log?: Log;
}) {
  const { sqlite, connections, log = noopLog } = options;
  const dismissals = () =>
    new Set(
      syncDatabase(sqlite)
        .select()
        .from(hostSuggestionDismissals)
        .all()
        .map((row) => `${row.serviceId}:${row.connectionId}:${row.type}:${row.vmid}`),
    );
  return {
    async list() {
      const linked = options.listHosts();
      // A card marked as not running on a guest has nothing to suggest.
      const unlinked = options
        .listServices()
        .filter((service) => !linked.has(service.id) && !service.hostExternal);
      const hostConnections = (await connections.listConnections()).filter((item) =>
        hasInventoryDomain(item.type, 'hosts'),
      );
      const collected = await Promise.all(
        hostConnections.map(async (connection) => {
          try {
            const inventory = (await connections.inventoryData(connection.id)) as {
              data: HostInventoryData;
            } | null;
            if (!inventory || typeof inventory !== 'object') throw new Error();
            const addresses = (await connections.addressData(
              connection.id,
              inventory.data.guests,
            )) as {
              data: HostGuestAddresses[];
            } | null;
            const byGuest = new Map(
              (addresses?.data ?? []).map((item) => [`${item.type}:${item.vmid}`, item]),
            );
            const facts: GuestFacts[] = [];
            for (const guest of inventory.data.guests) {
              const known = byGuest.get(`${guest.type}:${guest.vmid}`);
              facts.push({
                connectionId: connection.id,
                node: guest.node,
                vmid: guest.vmid,
                type: guest.type,
                name: guest.name,
                status: guest.status,
                config: known?.config ?? [],
                agent: known?.agent ?? [],
              });
            }
            return { facts, unavailableId: null };
          } catch (error) {
            log.warn(
              { err: error, connection: connection.id, integration: connection.type },
              'host suggestions: integration inventory unavailable',
            );
            return { facts: [], unavailableId: connection.id };
          }
        }),
      );
      const guests: GuestFacts[] = [];
      const unavailable: number[] = [];
      for (const item of collected) {
        guests.push(...item.facts);
        if (item.unavailableId !== null) unavailable.push(item.unavailableId);
      }
      const resolutions = new Map<string, Promise<string | null>>();
      const cards = await Promise.all(
        unlinked.map(async (service) => ({
          id: service.id,
          addresses: await cardAddresses(service, options.resolver, resolutions),
        })),
      );
      return {
        suggestions: rankSuggestions(cards, guests, dismissals()),
        unavailableConnections: unavailable,
      };
    },
    /** Records or clears a dismissal for one card and guest. */
    setDismissed(serviceId: number, host: HostLink, dismissed: boolean) {
      if (!sqlite.prepare('SELECT id FROM services WHERE id=?').get(serviceId)) return false;
      if (dismissed)
        sqlite
          .prepare(
            'INSERT OR IGNORE INTO host_suggestion_dismissals(service_id,connection_id,node,vmid,type,created_at) VALUES(?,?,?,?,?,?)',
          )
          .run(serviceId, host.connectionId, host.node, host.vmid, host.type, Date.now());
      else
        sqlite
          .prepare(
            'DELETE FROM host_suggestion_dismissals WHERE service_id=? AND connection_id=? AND vmid=? AND type=?',
          )
          .run(serviceId, host.connectionId, host.vmid, host.type);
      return true;
    },
  };
}
