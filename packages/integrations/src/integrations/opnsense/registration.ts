import { connectionFlagOn } from '../../integration-manifest.js';
import {
  defineBackendIntegration,
  transportFrom,
  type IntegrationContext,
  type InputErrorFactory,
} from '../../backend.js';
import { OpnSenseError, createOpnSenseAdapter } from './backend.js';
import { opnsenseDefinition } from './definition.js';

const configured = (context: IntegrationContext, inputError: InputErrorFactory) => {
  const adapter = createOpnSenseAdapter(transportFrom(context), inputError);
  const config = adapter.validate({
    url: String(context.publicConfig.url ?? ''),
    tokenId: context.credentials.tokenId ?? '',
    secret: context.credentials.secret ?? '',
  });
  return { adapter, config };
};

export function createOpnSenseRegistration(inputError: InputErrorFactory) {
  return defineBackendIntegration(opnsenseDefinition, {
    retryDelaySeconds: (error) =>
      error instanceof OpnSenseError && (error.kind === 'auth' || error.kind === 'rate-limited')
        ? 60
        : null,
    prepare(context: IntegrationContext) {
      const { adapter, config } = configured(context, inputError);
      return () => adapter.collect(config);
    },
    prepareNetworkClients(context: IntegrationContext) {
      const { adapter, config } = configured(context, inputError);
      const leases = connectionFlagOn(context.publicConfig.readDhcpLeases);
      return () => adapter.collectClients(config, { leases });
    },
    prepareNetworkCounters(context: IntegrationContext) {
      const { adapter, config } = configured(context, inputError);
      return () => adapter.collectCounters(config);
    },
  });
}
