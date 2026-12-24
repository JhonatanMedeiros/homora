import {
  defineBackendIntegration,
  type IntegrationContext,
  type InputErrorFactory,
} from '../../backend.js';
import { OpenWrtError, createOpenWrtAdapter } from './backend.js';
import { openWrtDefinition } from './definition.js';

export function createOpenWrtRegistration(inputError: InputErrorFactory) {
  const configured = (context: IntegrationContext) => {
    if (!context.ubus) throw new Error('Integration transport unavailable.');
    const adapter = createOpenWrtAdapter(context.ubus, inputError);
    const config = adapter.validate({
      url: String(context.publicConfig.url ?? ''),
      username: String(context.publicConfig.username ?? ''),
      secret: context.credentials.secret ?? '',
    });
    return { adapter, config };
  };
  return defineBackendIntegration(openWrtDefinition, {
    ubusSession: { usernameKey: 'username' },
    retryDelaySeconds: (error) =>
      error instanceof OpenWrtError && (error.kind === 'auth' || error.kind === 'rate-limited')
        ? 60
        : null,
    prepare(context: IntegrationContext) {
      const { adapter, config } = configured(context);
      return () => adapter.collect(config);
    },
    prepareNetworkClients(context: IntegrationContext) {
      const { adapter, config } = configured(context);
      return () => adapter.collectClients(config);
    },
    prepareNetworkCounters(context: IntegrationContext) {
      const { adapter, config } = configured(context);
      return () => adapter.collectCounters(config);
    },
  });
}
