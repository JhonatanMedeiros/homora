import {
  defineBackendIntegration,
  transportFrom,
  type IntegrationContext,
  type InputErrorFactory,
} from '../../backend.js';
import { prepareManifest } from '../../backend-manifest-adapter.js';
import { speedtestTrackerManifest } from './definition.js';
import { readSpeedtestHistory } from './history.js';

/** The summary stays the manifest; the history needs query parameters it cannot express. */
export function createSpeedtestTrackerRegistration(inputError: InputErrorFactory) {
  // The manifest names only codes of this union in its fields.
  const summary = prepareManifest(speedtestTrackerManifest, (code) =>
    inputError(code as Parameters<InputErrorFactory>[0]),
  );
  return defineBackendIntegration(speedtestTrackerManifest, {
    prepare: summary,
    prepareSpeedtestHistory(context: IntegrationContext) {
      // Validates the stored configuration the same way the summary does, before any request.
      summary(context);
      const transport = transportFrom(context);
      const connection = {
        url: String(context.publicConfig.url ?? ''),
        token: context.credentials.secret ?? '',
      };
      return (query) => readSpeedtestHistory(transport, connection, query);
    },
  });
}
