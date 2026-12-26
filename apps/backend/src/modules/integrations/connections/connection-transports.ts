import { integrationRegistry } from '../integration-registry.js';
import { createIntegrationTransport } from '../integration-transport.js';
import { createUbusTransport } from '../ubus-transport.js';
import type { ConnectionData, Credentials } from './integration-connection-config.js';

type Held = {
  revision: string | undefined;
  transport: ReturnType<typeof createIntegrationTransport>;
  ubus?: ReturnType<typeof createUbusTransport>;
};

/**
 * What a connection reads through. Where the integration signs in, the transports and their session
 * are kept between calls, per connection revision.
 */
export function createConnectionTransports(clock: () => number) {
  const kept = new Map<number, Held>();
  return {
    context(type: string, data: ConnectionData, keys: Credentials, id?: number, revision?: string) {
      const registration = integrationRegistry.get(type);
      const auth = registration?.sessionAuth;
      const ubus = registration?.ubusSession;
      const cached = id === undefined ? undefined : kept.get(id);
      let held = cached && cached.revision === revision ? cached : undefined;
      if (!held) {
        held = {
          revision,
          transport: createIntegrationTransport(data, keys, 'error', undefined, auth),
          ...(ubus ? { ubus: createUbusTransport(data, keys, ubus, clock) } : {}),
        };
        if (id !== undefined && revision !== undefined && (auth || ubus)) kept.set(id, held);
      }
      return {
        publicConfig: data,
        credentials: keys,
        transport: held.transport,
        ...(held.ubus ? { ubus: held.ubus } : {}),
      };
    },
    /** For address evidence: a missing guest agent is an empty answer, not a failure. */
    addressContext: (data: ConnectionData, keys: Credentials) => ({
      publicConfig: data,
      credentials: keys,
      transport: createIntegrationTransport(data, keys, 'empty', 2_000_000),
    }),
    forget(id: number) {
      kept.delete(id);
    },
  };
}
