import {
  defineBackendIntegration,
  transportFrom,
  type IntegrationContext,
  type InputErrorFactory,
} from '../../backend.js';
import { connectionFlagOn } from '../../integration-manifest.js';
import { UnifiError, createUnifiAdapter } from './backend.js';
import { unifiDefinition } from './definition.js';

export function createUnifiRegistration(inputError: InputErrorFactory) {
  const configured = (context: IntegrationContext) => {
    const adapter = createUnifiAdapter(transportFrom(context), inputError);
    const config = adapter.validate({
      url: String(context.publicConfig.url ?? ''),
      siteId: String(context.publicConfig.siteId ?? ''),
      secret: context.credentials.secret ?? '',
    });
    return { adapter, config, internalRead: connectionFlagOn(context.publicConfig.internalRead) };
  };
  return defineBackendIntegration(unifiDefinition, {
    retryDelaySeconds(error) {
      if (!(error instanceof UnifiError)) return null;
      if (error.kind === 'auth') return 60;
      return error.kind === 'rate-limited' ? (error.retryAfterSeconds ?? 60) : null;
    },
    prepare(context: IntegrationContext) {
      const { adapter, config } = configured(context);
      return () => adapter.collect(config);
    },
    prepareNetworkClients(context: IntegrationContext) {
      const { adapter, config, internalRead } = configured(context);
      return () => adapter.collectClients(config, internalRead);
    },
    prepareNetworkCounters(context: IntegrationContext) {
      const { adapter, config, internalRead } = configured(context);
      return () => adapter.collectCounters(config, internalRead);
    },
  });
}
