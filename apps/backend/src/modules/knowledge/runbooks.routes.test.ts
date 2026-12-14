import { afterEach, describe, expect, it } from 'vitest';
import { knowledgeApp } from '../../test-support/knowledge-app.js';

let close: (() => Promise<unknown>) | undefined;
afterEach(async () => close?.());

const content = (fields: object = {}) => ({
  title: 'Restart the media proxy',
  purpose: 'Recover from 502',
  applicability: 'Media service',
  instructions: 'Check the proxy log.\n\n```\njournalctl -u proxy\n```',
  steps: [{ title: 'Read the log', detail: '' }],
  ...fields,
});

type Saved = {
  id: number;
  uid: string;
  revision: number;
  version: number;
  content: ReturnType<typeof content> & { steps: { id: string; title: string; detail: string }[] };
  monitors: { id: number }[];
  referencedBy: { id: number }[];
  references: { id: number }[];
};

async function setup() {
  const lab = await knowledgeApp();
  close = () => lab.app.close();
  const create = async (fields: object = {}, monitorIds: number[] = []) =>
    lab.call('POST', '/api/knowledge/runbooks', { content: content(fields), monitorIds });
  const titles = async (query = '') =>
    (await lab.call('GET', `/api/knowledge/runbooks${query}`))
      .json<{ runbooks: { title: string }[] }>()
      .runbooks.map((runbook) => runbook.title);
  return { ...lab, create, titles };
}

describe('runbook routes', () => {
  it('keeps immutable revisions and refuses a stale edit', async () => {
    const { call, create, service } = await setup();
    const media = await service('Media', 'https://media.example');
    const first = (await create()).json<Saved>();
    expect(first).toMatchObject({ revision: 1, version: 1 });
    const stepId = first.content.steps[0]!.id;

    // Bindings alone change the version, not the text's history.
    const bound = (
      await call('PUT', `/api/knowledge/runbooks/${first.id}`, {
        content: first.content,
        monitorIds: [media],
        version: 1,
      })
    ).json<Saved>();
    expect(bound).toMatchObject({ revision: 1, version: 2, monitors: [{ id: media }] });

    const edited = (
      await call('PUT', `/api/knowledge/runbooks/${first.id}`, {
        content: { ...bound.content, title: 'Restart the proxy' },
        monitorIds: [media],
        version: 2,
      })
    ).json<Saved>();
    expect(edited).toMatchObject({ revision: 2, version: 3 });
    expect(edited.content.steps[0]!.id).toBe(stepId);

    const stale = await call('PUT', `/api/knowledge/runbooks/${first.id}`, {
      content: first.content,
      monitorIds: [],
      version: 1,
    });
    expect(stale.statusCode).toBe(409);
    expect(stale.json()).toMatchObject({ code: 'knowledge-conflict' });

    const history = (await call('GET', `/api/knowledge/runbooks/${first.id}/revisions`)).json<{
      revisions: { revision: number; content: { title: string } }[];
    }>().revisions;
    expect(history.map((entry) => [entry.revision, entry.content.title])).toEqual([
      [2, 'Restart the proxy'],
      [1, 'Restart the media proxy'],
    ]);
  });

  it('searches, filters by monitor and hides archived runbooks until restored', async () => {
    const { call, create, titles, service } = await setup();
    const media = await service('Media', 'https://media.example');
    const bound = (await create({}, [media])).json<Saved>();
    await create({ title: 'Renew certificate', instructions: 'Run the 100% renewal', steps: [] });
    expect(await titles('?q=journalctl')).toEqual(['Restart the media proxy']);
    expect(await titles('?q=100%25')).toEqual(['Renew certificate']);
    expect(await titles(`?monitorId=${media}`)).toEqual(['Restart the media proxy']);

    await call('PUT', `/api/knowledge/runbooks/${bound.id}/archive`, {
      archived: true,
      version: bound.version,
    });
    expect(await titles()).toEqual(['Renew certificate']);
    expect(await titles('?archived=true')).toEqual(['Restart the media proxy']);
    await call('PUT', `/api/knowledge/runbooks/${bound.id}/archive`, {
      archived: false,
      version: bound.version + 1,
    });
    expect(await titles()).toHaveLength(2);
  });

  it('will not delete a runbook another one links to', async () => {
    const { call, create } = await setup();
    const target = (await create()).json<Saved>();
    const source = (
      await create({ title: 'Outage', instructions: `[Restart](runbook:${target.uid})` })
    ).json<Saved>();
    expect(source.references).toMatchObject([{ id: target.id }]);
    const refused = await call('DELETE', `/api/knowledge/runbooks/${target.id}`);
    expect(refused.statusCode).toBe(409);
    expect(refused.json()).toMatchObject({ code: 'runbook-referenced' });
    expect((await call('DELETE', `/api/knowledge/runbooks/${source.id}`)).statusCode).toBe(200);
    expect((await call('DELETE', `/api/knowledge/runbooks/${target.id}`)).statusCode).toBe(200);
    expect((await call('GET', `/api/knowledge/runbooks/${target.id}`)).statusCode).toBe(404);
  });

  it('refuses credentials and unknown monitors without saving anything', async () => {
    const { call, create, titles, sqlite } = await setup();
    const secret = await create({ instructions: 'password: hunter2hunter2' });
    expect(secret.json()).toMatchObject({ code: 'knowledge-secret' });
    expect((await create({}, [999])).statusCode).toBe(404);
    expect(await titles()).toEqual([]);
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM knowledge_runbook_revisions').get()).toEqual({
      n: 0,
    });
    await create();
    const audit = (await call('GET', '/api/audit-log?limit=20')).body;
    expect(audit).not.toContain('journalctl');
  });

  it('needs a session', async () => {
    const { app } = await setup();
    const response = await app.inject({ method: 'GET', url: '/api/knowledge/runbooks' });
    expect(response.statusCode).toBe(401);
  });
});
