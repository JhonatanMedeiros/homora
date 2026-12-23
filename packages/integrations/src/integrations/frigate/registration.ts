import {
  defineBackendIntegration,
  transportFrom,
  type IntegrationContext,
  type InputErrorFactory,
} from '../../backend.js';
import { FrigateError, createFrigateAdapter } from './backend.js';
import { frigateDefinition } from './definition.js';

export function createFrigateRegistration(inputError: InputErrorFactory) {
  return defineBackendIntegration(frigateDefinition, {
    /**
     * Frigate returns the JWT only as a cookie and accepts it back as Bearer (ADR 0071). Bearer
     * requests do not renew it, so the session is not extended by reads.
     */
    sessionAuth: {
      loginPath: '/api/login',
      body: {
        user: { source: 'config', key: 'username' },
        password: { source: 'secret' },
      },
      tokenFrom: { type: 'cookie', name: { configKey: 'cookieName', fallback: 'frigate_token' } },
      tokenFormat: 'printable',
      sendAs: { type: 'bearer' },
      defaultValiditySeconds: 3600,
      refreshOnSuccess: false,
    },
    retryDelaySeconds(error) {
      if (!(error instanceof FrigateError)) return null;
      if (error.kind === 'auth') return 60;
      return error.kind === 'rate-limited' ? (error.retryAfterSeconds ?? 60) : null;
    },
    prepare(context: IntegrationContext) {
      const adapter = createFrigateAdapter(transportFrom(context), inputError);
      const cookieName = context.publicConfig.cookieName;
      const config = adapter.validate({
        url: String(context.publicConfig.url ?? ''),
        username: String(context.publicConfig.username ?? ''),
        secret: context.credentials.secret ?? '',
        ...(typeof cookieName === 'string' ? { cookieName } : {}),
      });
      return () => adapter.collect(config);
    },
  });
}
