import type { FastifyInstance } from 'fastify';
import { releaseNotes as routes } from '@homora/contracts';
import { errorBody, registerRoute } from '../../core/http/index.js';
import { createReleaseNotes } from './release-notes.js';
import { DEMO_RELEASE_FEED } from './release-notes-demo.js';

/** What changed in each release, for the "What's new" dialog. */
export function registerReleaseNoteRoutes(
  app: FastifyInstance,
  { developmentMocks }: { developmentMocks: boolean },
) {
  const releaseNotes = createReleaseNotes();
  registerRoute(app, routes.read, async ({ reply }) => {
    if (developmentMocks) return { feed: DEMO_RELEASE_FEED, demo: true };
    const feed = await releaseNotes();
    return feed === null
      ? reply.code(503).send(errorBody('internal-error'))
      : { feed, demo: false };
  });
}
