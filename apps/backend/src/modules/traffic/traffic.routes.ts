import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { networkTrafficRoutes as traffic } from '@homora/contracts';
import { errorBody, registerRoute } from '../../core/http/index.js';
import type { PersonWriter } from '../../core/person-writer.js';
import { trafficHistory } from './traffic-history.js';
import {
  listTrafficSources,
  setTrafficRecording,
  type CollectsTraffic,
} from './traffic-sources.js';

type Dependencies = {
  db: DatabaseSync;
  writer: PersonWriter;
  collects: CollectsTraffic;
  /** Recording was just turned on for this connection. */
  onRecording: (connectionId: number) => void;
};

export function registerTrafficRoutes(
  app: FastifyInstance,
  { db, writer, collects, onRecording }: Dependencies,
) {
  registerRoute(app, traffic.sources, () => ({ sources: listTrafficSources(db, collects) }));
  registerRoute(app, traffic.history, ({ query }) =>
    trafficHistory(db, query.connectionId, query.device, query.period),
  );
  registerRoute(app, traffic.set, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    const id = Number(params.id);
    const result = setTrafficRecording(db, collects, id, body);
    if (result === 'missing') return reply.code(404).send(errorBody('integration-not-found'));
    if (result === 'unsupported') return reply.code(400).send(errorBody('invalid-data'));
    record('network-traffic', params.id);
    if (body.recording) onRecording(id);
    return { ok: true as const };
  });
}
