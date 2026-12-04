import type { FastifyInstance } from 'fastify';
import { SESSION_ROUTE, errorBody } from '../../core/http/index.js';
import { createReleaseNotes } from './release-notes.js';
import { DEMO_RELEASE_FEED } from './release-notes-demo.js';

/** What changed in each release, for the "What's new" dialog. */
export function registerReleaseNoteRoutes(
  app: FastifyInstance,
  { developmentMocks }: { developmentMocks: boolean },
) {
  const releaseNotes = createReleaseNotes();
  app.get('/api/release-notes', SESSION_ROUTE, async (_request, reply) => {
    if (developmentMocks) return { feed: DEMO_RELEASE_FEED, demo: true };
    const feed = await releaseNotes();
    return feed === null
      ? reply.code(503).send(errorBody('internal-error'))
      : { feed, demo: false };
  });
}
