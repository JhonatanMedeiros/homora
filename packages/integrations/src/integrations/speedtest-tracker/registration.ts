import {
  defineBackendIntegration,
  transportFrom,
  type IntegrationContext,
  type InputErrorFactory,
  type IntegrationTransport,
} from '../../backend.js';
import { prepareManifest } from '../../backend-manifest-adapter.js';
import { speedtestTrackerManifest } from './definition.js';
import { ACCEPT, ZONED, readSpeedtestHistory, record } from './history.js';

/** The service leaves the text of a speed out when it measured zero. */
const measuredZeroes = (row: Record<string, unknown>) =>
  Object.fromEntries(
    ['download', 'upload']
      .filter((way) => row[way] === 0 && row[`${way}_bits_human`] === undefined)
      .map((way) => [`${way}_bits_human`, '0.00 bps']),
  );

/**
 * What the manifest cannot say about the list it asks for: an empty one is "no result yet", a zero
 * is still a measurement, and the test's own `timestamp`, which carries its zone, is when it ran.
 * `created_at` has none.
 */
function newestCompleted(transport: IntegrationTransport): IntegrationTransport {
  return async (request) => {
    const response = await transport({ ...request, accept: ACCEPT });
    const body = record(response.body);
    if (response.status !== 200 || !Array.isArray(body?.data)) return response;
    if (body.data.length === 0) return { ...response, status: 404 };
    const row = record(body.data[0]);
    if (!row) return response;
    const at = record(row.data)?.timestamp;
    const zoned = typeof at === 'string' && ZONED.test(at) ? { created_at: at } : {};
    return {
      ...response,
      body: { ...body, data: [{ ...row, ...zoned, ...measuredZeroes(row) }] },
    };
  };
}

/** The summary stays the manifest; the history needs query parameters it cannot express. */
export function createSpeedtestTrackerRegistration(inputError: InputErrorFactory) {
  // The manifest names only codes of this union in its fields.
  const summary = prepareManifest(speedtestTrackerManifest, (code) =>
    inputError(code as Parameters<InputErrorFactory>[0]),
  );
  return defineBackendIntegration(speedtestTrackerManifest, {
    prepare: (context: IntegrationContext) =>
      summary({ ...context, transport: newestCompleted(transportFrom(context)) }),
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
