import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { knowledgeApp } from '../../test-support/knowledge-app.js';

let close: (() => Promise<unknown>) | undefined;
afterEach(async () => close?.());

type Run = {
  id: number;
  version: number;
  revision: number;
  currentRevision: number;
  result: string | null;
  endedAt: number | null;
  content: { steps: { id: string; title: string }[] };
  progress: { stepId: string; done: boolean; note: string }[];
};

async function setup() {
  const lab = await knowledgeApp();
  close = () => lab.app.close();
  const media = await lab.service('Media', 'https://media.example');
  const runbook = (
    await lab.call('POST', '/api/knowledge/runbooks', {
      content: {
        title: 'Restart',
        purpose: '',
        applicability: '',
        instructions: '',
        steps: [{ title: 'Read the log', detail: '' }],
      },
      monitorIds: [media],
    })
  ).json<{ id: number; content: { steps: { id: string }[] } }>();
  const incidentId = lab.incident(media, 1000, null);
  /** For the incident, unless `alone` starts it by itself. */
  const start = (startKey: string = randomUUID(), alone = false) =>
    lab.call('POST', '/api/knowledge/runs', {
      runbookId: runbook.id,
      ...(alone ? {} : { incidentId }),
      startKey,
    });
  const get = async (id: number) =>
    (await lab.call('GET', `/api/knowledge/runs/${id}`)).json<Run>();
  const open = () =>
    lab.sqlite.prepare('SELECT ended_at FROM service_incidents WHERE id=?').get(incidentId);
  return { ...lab, runbook, incidentId, start, get, open };
}

describe('checklist runs', () => {
  it('joins a repeated or competing start instead of creating another', async () => {
    const { start, sqlite } = await setup();
    const key = randomUUID();
    const first = (await start(key)).json<Run>();
    expect((await start(key)).json<Run>().id).toBe(first.id);
    expect((await start()).json<Run>().id).toBe(first.id);
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM knowledge_runs').get()).toEqual({ n: 1 });
  });

  it('keeps progress on its revision, refuses stale tabs and leaves the incident open', async () => {
    const { call, runbook, start, get, open } = await setup();
    const run = (await start()).json<Run>();
    const step = run.content.steps[0]!.id;
    const saved = await call('PUT', `/api/knowledge/runs/${run.id}/steps/${step}`, {
      done: true,
      note: 'Proxy had crashed',
      version: run.version,
    });
    expect(saved.statusCode).toBe(200);
    const stale = await call('PUT', `/api/knowledge/runs/${run.id}`, {
      notes: 'From another tab',
      version: run.version,
    });
    expect(stale.json()).toMatchObject({ code: 'knowledge-conflict' });

    await call('PUT', `/api/knowledge/runbooks/${runbook.id}`, {
      content: {
        title: 'Restart better',
        purpose: '',
        applicability: '',
        instructions: '',
        steps: [{ title: 'A new step', detail: '' }],
      },
      monitorIds: [],
      version: 1,
    });
    const resumed = await get(run.id);
    expect(resumed).toMatchObject({
      revision: 1,
      currentRevision: 2,
      progress: [{ stepId: step, done: true, note: 'Proxy had crashed' }],
      content: { steps: [{ title: 'Read the log' }] },
    });

    const finished = (
      await call('PUT', `/api/knowledge/runs/${run.id}/finish`, {
        result: 'helped',
        version: resumed.version,
      })
    ).json<Run>();
    expect(finished.result).toBe('helped');
    expect(open()).toEqual({ ended_at: null });
    const again = await call('PUT', `/api/knowledge/runs/${run.id}`, {
      notes: 'late',
      version: finished.version,
    });
    expect(again.json()).toMatchObject({ code: 'run-finished' });
  });

  it('does not finish a run when the incident recovers', async () => {
    const { start, get, sqlite, incidentId } = await setup();
    const run = (await start()).json<Run>();
    sqlite.prepare('UPDATE service_incidents SET ended_at=2000 WHERE id=?').run(incidentId);
    expect((await get(run.id)).endedAt).toBeNull();
  });

  it('counts outcomes and only lets the runbook go once its runs are gone', async () => {
    const { call, runbook, start } = await setup();
    const run = (await start()).json<Run>();
    const active = await call('DELETE', `/api/knowledge/runs/${run.id}`);
    expect(active.json()).toMatchObject({ code: 'run-active' });
    await call('PUT', `/api/knowledge/runs/${run.id}/finish`, {
      result: 'not-helped',
      version: run.version,
    });
    const detail = (await call('GET', `/api/knowledge/runbooks/${runbook.id}`)).json();
    expect(detail).toMatchObject({ runCount: 1, outcomes: { 'not-helped': 1, helped: 0 } });
    const kept = await call('DELETE', `/api/knowledge/runbooks/${runbook.id}`);
    expect(kept.json()).toMatchObject({ code: 'runbook-referenced' });
    expect((await call('DELETE', `/api/knowledge/runs/${run.id}`)).statusCode).toBe(200);
    expect((await call('DELETE', `/api/knowledge/runbooks/${runbook.id}`)).statusCode).toBe(200);
  });

  it('starts no run of an archived runbook and takes no credential in notes', async () => {
    const { call, runbook, start } = await setup();
    const run = (await start()).json<Run>();
    const secret = await call('PUT', `/api/knowledge/runs/${run.id}`, {
      notes: 'token=abcd1234efgh5678',
      version: run.version,
    });
    expect(secret.json()).toMatchObject({ code: 'knowledge-secret' });
    await call('PUT', `/api/knowledge/runbooks/${runbook.id}/archive`, {
      archived: true,
      version: 1,
    });
    const refused = await start(randomUUID(), true);
    expect(refused.json()).toMatchObject({ code: 'runbook-archived' });
  });
});
