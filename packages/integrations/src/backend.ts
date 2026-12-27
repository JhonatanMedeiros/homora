import type { IntegrationDefinition } from './integration-manifest.js';
import type { NetworkClientsReading } from './network-clients.js';
import type { NetworkCountersReading } from './network-counters.js';
import type { SpeedtestHistoryPage, SpeedtestHistoryQuery } from './speedtest-history.js';
import type { UbusTransport } from './ubus.js';

export type * from './network-clients.js';
export * from './network-counters.js';
export * from './speedtest-history.js';
export type * from './ubus.js';

/** Implementations are built into Homora; the host supplies the restricted GET transport. */
export interface IntegrationAdapter<Config, Data> {
  type: string;
  label: string;
  capabilities: readonly string[];
  validate(config: Config): Config;
  collect(config: Config): Promise<Data>;
}

export type IntegrationMetadata = { type: string; label: string; capabilities: readonly string[] };
/** A reviewed, built-in login exchange; service-specific wire formats stay with the integration. */
export type SessionAuthProfile = {
  loginPath: string;
  /**
   * Fixed query parameters of the login request, owned by the registration. Never editable by the
   * user and never credentials: the host bounds, validates and encodes them (ADR 0028).
   */
  loginQuery?: Readonly<Record<string, string>>;
  body: Readonly<
    Record<string, { source: 'secret' | 'tokenId' } | { source: 'config'; key: string }>
  >;
  /** Where the session token is: a JSON body path, or one named cookie (ADR 0071). */
  tokenFrom:
    | { type: 'body'; path: readonly string[] }
    | {
        type: 'cookie';
        /** Fixed, or read from a public connection field with a default. */
        name: string | { configKey: string; fallback: string };
      };
  validityPath?: readonly string[];
  validPath?: readonly string[];
  /** The login response must hold exactly this integer at the path (for example `errorCode: 0`). */
  successCode?: { path: readonly string[]; value: number };
  /**
   * Other codes an HTTP 200 reply carries at the `successCode` path. `revoked`: the token stopped
   * being accepted, so sign in again and repeat the read once. `rateLimited`: the login was refused
   * for its pace, not for the credential.
   */
  replyCodes?: { revoked?: readonly number[]; rateLimited?: number };
  /** Used when the API does not return a lifetime. */
  defaultValiditySeconds?: number;
  tokenFormat: 'base64' | 'printable';
  sendAs:
    | { type: 'header'; name: 'x-ftl-sid' | 'x-api-key' }
    | { type: 'bearer' }
    /** `Authorization: <scheme>=<token>`; the scheme is one of a closed, enumerated set. */
    | { type: 'authorization'; scheme: 'access-token' }
    /** Back as `Cookie`, under the captured name; only with a cookie `tokenFrom`. */
    | { type: 'cookie' };
  refreshOnSuccess: boolean;
};
export type IntegrationTransport = (request: {
  origin: string;
  path: string;
  authorization?: string;
  /** For a service that answers a browser page, not an error status, to a request without it. */
  accept?: 'application/json';
  apiKey?: string;
  maxBodyBytes?: number;
}) => Promise<{ status: number; body: unknown; retryAfterSeconds?: number }>;
export type IntegrationContext = {
  publicConfig: Record<string, unknown>;
  credentials: { secret?: string; ca?: string; tokenId?: string };
  transport?: IntegrationTransport;
  /** Only for a registration that declares `ubusSession`. */
  ubus?: UbusTransport;
};
export type IntegrationWidgetQuery = (operation: string, params: unknown) => Promise<unknown>;
export type InputErrorFactory = (
  code: 'invalid-data' | 'https-url-required' | 'invalid-token' | 'invalid-config',
) => Error;

export function transportFrom(context: IntegrationContext): IntegrationTransport {
  if (!context.transport) throw new Error('Integration transport unavailable.');
  return context.transport;
}
export type IntegrationRegistration = IntegrationMetadata & {
  /** Reviewed built-in session login profile; it does not authorize arbitrary POST requests. */
  sessionAuth?: SessionAuthProfile;
  /**
   * Reads over ubus, signed in by the host with the rpcd login named by this public field and the
   * connection secret. It grants the closed set of `UbusReadCall` and nothing else (ADR 0076).
   */
  ubusSession?: { usernameKey: string };
  definition?: IntegrationDefinition;
  prepare?: (context: IntegrationContext) => () => Promise<unknown>;
  prepareInventory?: (context: IntegrationContext) => () => Promise<unknown>;
  /**
   * The individual clients of a network source, with a bounded number of reads. Declaring it says
   * the connection type can collect; the host still asks only with that connection's consent.
   */
  prepareNetworkClients?: (context: IntegrationContext) => () => Promise<NetworkClientsReading>;
  /** One sample of the source's interface byte counters. It names no client. */
  prepareNetworkCounters?: (context: IntegrationContext) => () => Promise<NetworkCountersReading>;
  /** One page of past speed tests, newest first, read from the service each time. */
  prepareSpeedtestHistory?: (
    context: IntegrationContext,
  ) => (query: SpeedtestHistoryQuery) => Promise<SpeedtestHistoryPage>;
  /** Every monitored system, complete or not at all. Authenticated inventory suggestions only. */
  prepareSystems?: (context: IntegrationContext) => () => Promise<unknown>;
  /** Shape of the authenticated inventory capability, if the integration provides one. */
  inventoryDomain?: 'hosts' | 'resources';
  prepareAddresses?: (
    context: IntegrationContext,
  ) => (guests: readonly unknown[]) => Promise<unknown>;
  /** Narrow, explicitly registered reads for connected page widgets. */
  prepareWidgetQuery?: (context: IntegrationContext) => IntegrationWidgetQuery;
  /** Return retry delay in seconds for an error, or null when it should not trigger a pause. */
  retryDelaySeconds?: (error: unknown) => number | null;
};

/** Derive public metadata from the definition so the registry cannot drift from it. */
export function defineBackendIntegration(
  definition: IntegrationDefinition,
  hooks: Pick<
    IntegrationRegistration,
    | 'prepare'
    | 'prepareInventory'
    | 'prepareAddresses'
    | 'prepareSystems'
    | 'prepareNetworkClients'
    | 'prepareNetworkCounters'
    | 'prepareSpeedtestHistory'
    | 'prepareWidgetQuery'
    | 'retryDelaySeconds'
    | 'sessionAuth'
    | 'ubusSession'
  >,
): IntegrationRegistration {
  if (definition.inventoryDomain && !hooks.prepareInventory)
    throw new Error(`Integration ${definition.type} declares inventory without an inventory hook.`);
  if (hooks.prepareAddresses && definition.inventoryDomain !== 'hosts')
    throw new Error(`Integration ${definition.type} declares addresses without host inventory.`);
  return {
    ...hooks,
    type: definition.type,
    label: definition.label,
    capabilities: definition.capabilities,
    inventoryDomain: definition.inventoryDomain,
    definition,
  };
}
