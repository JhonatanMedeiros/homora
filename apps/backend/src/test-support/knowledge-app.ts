import { createDatabase, getSqliteHandle } from '@homora/db';
import { createApp } from '../app.js';
import { captureIncidentContext } from '../modules/knowledge/index.js';
import { createTestSession } from './test-auth.js';

const ORIGIN = 'http://localhost:5173';

/** An application with one signed-in person, ready for monitors and incidents. */
export async function knowledgeApp() {
  const database = createDatabase(':memory:');
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth);
  const sqlite = getSqliteHandle(database.db);
  const headers = { origin: ORIGIN, cookie };
  const call = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url, headers, payload });
  const service = async (name: string, url: string) =>
    (await call('POST', '/api/services', { name, url, category: 'Lab' })).json<{ id: number }>().id;
  /** A measured incident, with the topology the monitor would have recorded as it opened. */
  const incident = (
    monitorId: number,
    startedAt: number,
    endedAt: number | null,
    { reason = 'error-status', httpStatus = 502 as number | null } = {},
  ) => {
    const id = Number(
      sqlite
        .prepare(
          'INSERT INTO service_incidents(service_id,started_at,ended_at,reason,http_status) VALUES(?,?,?,?,?)',
        )
        .run(monitorId, startedAt, endedAt, reason, httpStatus).lastInsertRowid,
    );
    captureIncidentContext(sqlite, id);
    return id;
  };
  return { app, sqlite, headers, call, service, incident };
}
