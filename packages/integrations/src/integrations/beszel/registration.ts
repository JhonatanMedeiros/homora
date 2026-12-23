import {
  defineBackendIntegration,
  transportFrom,
  type IntegrationContext,
  type InputErrorFactory,
} from '../../backend.js';
import { BeszelError, createBeszelAdapter, type Config } from './backend.js';
import { beszelDefinition } from './definition.js';

function configFrom(context: IntegrationContext): Config {
  return {
    url: String(context.publicConfig.url ?? ''),
    identity: String(context.publicConfig.identity ?? ''),
    secret: context.credentials.secret ?? '',
  };
}

export function createBeszelRegistration(inputError: InputErrorFactory) {
  return defineBackendIntegration(beszelDefinition, {
    /**
     * PocketBase password exchange. The account email is public configuration named `identity`,
     * not `tokenId`: the issue draft reused `tokenId` for an email, and `tokenId` is a credential
     * identity. The password is the only secret. The host sends the token as Bearer.
     */
    sessionAuth: {
      loginPath: '/api/collections/users/auth-with-password',
      body: {
        identity: { source: 'config', key: 'identity' },
        password: { source: 'secret' },
      },
      tokenFrom: { type: 'body', path: ['token'] },
      tokenFormat: 'printable',
      sendAs: { type: 'bearer' },
      defaultValiditySeconds: 3600,
      refreshOnSuccess: true,
    },
    retryDelaySeconds(error) {
      if (!(error instanceof BeszelError)) return null;
      if (error.kind === 'auth') return 60;
      if (error.kind !== 'rate-limited') return null;
      const retry = error.retryAfterSeconds;
      if (retry === undefined || !Number.isFinite(retry) || retry < 60) return 60;
      return Math.min(Math.floor(retry), 15 * 60);
    },
    prepare(context: IntegrationContext) {
      const adapter = createBeszelAdapter(transportFrom(context), inputError);
      const config = adapter.validate(configFrom(context));
      return () => adapter.collect(config);
    },
    prepareSystems(context: IntegrationContext) {
      const adapter = createBeszelAdapter(transportFrom(context), inputError);
      const config = adapter.validate(configFrom(context));
      return () => adapter.systems(config);
    },
    prepareWidgetQuery(context: IntegrationContext) {
      const adapter = createBeszelAdapter(transportFrom(context), inputError);
      const config = adapter.validate(configFrom(context));
      return async (operation, params) => {
        if (
          operation !== 'host-summary' ||
          !params ||
          typeof params !== 'object' ||
          Array.isArray(params) ||
          Object.keys(params).length > 0
        )
          throw new Error('Invalid Beszel widget query.');
        const summary = await adapter.collect(config);
        // The widget source validates the host payload and requires this flag, as the
        // healthchecks and Home Assistant queries already do. Staleness is decided by the
        // source cache host, never here, so it is always false.
        return { ...summary, fetchedAt: Date.now(), stale: false };
      };
    },
  });
}
