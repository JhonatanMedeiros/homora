import {
  defineBackendIntegration,
  transportFrom,
  type IntegrationContext,
  type InputErrorFactory,
} from '../../backend.js';
import { MikroTikError, createMikroTikAdapter } from './backend.js';
import { mikroTikDefinition } from './definition.js';

export function createMikroTikRegistration(inputError: InputErrorFactory) {
  const configured = (context: IntegrationContext) => {
    const adapter = createMikroTikAdapter(transportFrom(context), inputError);
    const config = adapter.validate({
      url: String(context.publicConfig.url ?? ''),
      username: String(context.publicConfig.username ?? ''),
      secret: context.credentials.secret ?? '',
    });
    return { adapter, config };
  };
  return defineBackendIntegration(mikroTikDefinition, {
    retryDelaySeconds: (error) =>
      error instanceof MikroTikError && error.kind === 'auth' ? 60 : null,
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
