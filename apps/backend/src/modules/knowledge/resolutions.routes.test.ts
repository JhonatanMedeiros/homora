import { expect, it, vi } from 'vitest';
import { knowledgeApp } from '../../test-support/knowledge-app.js';

// oxlint-disable-next-line typescript/no-floating-promises -- Bun awaits the hoisted mock factory.
vi.mock('../monitoring/monitor.js', () => ({
  createServiceMonitor: () => ({
    run: async () => {},
    invalidate: async () => {},
    snapshot: () => ({}),
  }),
  startServiceMonitor: () => () => {},
}));

const fields = {
  cause: 'resources',
  diagnosis: 'Memory was exhausted',
  solution: '  Restart the media server  ',
  prevention: '',
};

async function setup() {
  const context = await knowledgeApp();
  const monitor = await context.service('Media', 'https://media.example.test');
  const resolved = context.incident(monitor, 1000, 61_000);
  const open = context.incident(monitor, 90_000, null);
  const record = (incidentId = resolved, body: object = fields) =>
    context.call('POST', '/api/knowledge/resolutions', { ...body, incidentId });
  return { ...context, monitor, resolved, open, record };
}

it('requires a session for every read and write', async () => {
  const { app } = await setup();
  const routes = [
    ['GET', '/api/knowledge/monitors'],
    ['GET', '/api/knowledge/resolutions'],
    ['GET', '/api/knowledge/resolutions/1'],
    ['POST', '/api/knowledge/resolutions'],
    ['PUT', '/api/knowledge/resolutions/1'],
    ['DELETE', '/api/knowledge/resolutions/1'],
    ['GET', '/api/knowledge/incidents/1'],
    ['GET', '/api/knowledge/undocumented'],
    ['GET', '/api/knowledge/documented?monitorId=1'],
  ] as const;
  const codes = await Promise.all(
    routes.map(
      async ([method, url]) =>
        (await app.inject({ method, url, headers: { origin: 'http://localhost:5173' } }))
          .statusCode,
    ),
  );
  expect(codes).toEqual(routes.map(() => 401));
  await app.close();
});

it('records one private solution per resolved incident without touching the incident', async () => {
  const { app, sqlite, call, record, resolved, open } = await setup();
  const before = sqlite.prepare('SELECT * FROM service_incidents ORDER BY id').all();
  expect((await record(open)).json()).toMatchObject({ code: 'incident-not-resolved' });
  const created = await record();
  expect(created.statusCode).toBe(201);
  expect(created.json()).toMatchObject({
    incidentId: resolved,
    solution: 'Restart the media server',
    monitor: { name: 'Media' },
    origin: 'automatic',
    httpStatus: 502,
    author: { kind: 'user' },
    version: 1,
  });
  expect((await record()).json()).toMatchObject({ code: 'resolution-exists' });
  expect(sqlite.prepare('SELECT * FROM service_incidents ORDER BY id').all()).toEqual(before);
  expect((await call('GET', `/api/knowledge/incidents/${resolved}`)).json()).toMatchObject({
    resolution: { solution: 'Restart the media server' },
  });
  // Nothing written here reaches the audit trail.
  expect(JSON.stringify(sqlite.prepare('SELECT * FROM audit_events').all())).not.toContain(
    'Restart',
  );
  await app.close();
});

it('refuses blank solutions, unknown causes and credentials', async () => {
  const { app, record } = await setup();
  expect((await record(undefined, { ...fields, solution: '   ' })).statusCode).toBe(400);
  expect((await record(undefined, { ...fields, cause: 'gremlins' })).statusCode).toBe(400);
  const secret = await record(undefined, { ...fields, diagnosis: 'password=Sup3rS3cretValue' });
  expect(secret.json()).toMatchObject({ code: 'knowledge-secret' });
  await app.close();
});

it('edits with a version check, searches, filters and deletes', async () => {
  const { app, call, record, monitor, resolved } = await setup();
  const { id } = (await record()).json<{ id: number }>();
  const edit = (version: number) =>
    call('PUT', `/api/knowledge/resolutions/${id}`, {
      ...fields,
      solution: '100% full disk_1',
      version,
    });
  expect((await edit(1)).json()).toMatchObject({ version: 2 });
  expect((await edit(1)).json()).toMatchObject({ code: 'knowledge-conflict' });
  const found = async (query: string) =>
    (await call('GET', `/api/knowledge/resolutions?${query}`)).json<{ resolutions: unknown[] }>()
      .resolutions.length;
  await expect(found('q=100%25')).resolves.toBe(1);
  await expect(found('q=disk_1')).resolves.toBe(1);
  await expect(found('q=10_%25')).resolves.toBe(0);
  await expect(found(`monitorId=${monitor}&cause=resources`)).resolves.toBe(1);
  await expect(found('cause=network')).resolves.toBe(0);
  // The incident recovered in 1970, outside every recent window.
  await expect(found('days=90')).resolves.toBe(0);
  expect((await call('DELETE', `/api/knowledge/resolutions/${id}`)).json()).toEqual({ ok: true });
  await expect(found('q=disk')).resolves.toBe(0);
  expect((await call('GET', '/api/knowledge/undocumented')).json()).toMatchObject({
    incidents: [{ incidentId: resolved }],
  });
  await app.close();
});

it('keeps knowledge when the monitor disappears and never hands it to a replacement', async () => {
  const { app, sqlite, call, record, monitor, service } = await setup();
  await record();
  sqlite.prepare('DELETE FROM monitors WHERE id=?').run(monitor);
  const replacement = await service('Media', 'https://media.example.test');
  const [kept] = (await call('GET', '/api/knowledge/resolutions')).json<{
    resolutions: { incidentId: null; monitor: { id: null; name: string } }[];
  }>().resolutions;
  expect(kept).toMatchObject({ incidentId: null, monitor: { id: null, name: 'Media' } });
  expect(
    (await call('GET', `/api/knowledge/resolutions?monitorId=${replacement}`)).json(),
  ).toMatchObject({ resolutions: [] });
  await app.close();
});

it('records a solution for a reported incident and keeps it off the public status page', async () => {
  const { app, call, record, monitor } = await setup();
  const reported = await call('POST', `/api/services/${monitor}/incidents`, {
    phase: 'investigating',
    message: 'Outage',
    isPublic: true,
  });
  const { incident } = reported.json<{ incident: { id: number } }>();
  await call('POST', `/api/services/${monitor}/incidents/${incident.id}/updates`, {
    phase: 'resolved',
    message: 'Back',
    isPublic: true,
  });
  expect((await record(incident.id)).json()).toMatchObject({ origin: 'manual' });
  await call('PUT', `/api/services/${monitor}/public`, { isPublic: true });
  await call('PUT', '/api/public-status/admin', { enabled: true });
  const page = await app.inject({ method: 'GET', url: '/api/public/status' });
  expect(page.body).toContain('Back');
  expect(page.body).not.toContain('Restart the media server');
  expect(page.body).not.toContain('Memory was exhausted');
  await app.close();
});
