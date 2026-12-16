import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { knowledgeApp } from '../../../test-support/knowledge-app.js';
import { knowledgeSummary } from './insights.js';
import { startRun } from '../run-writes.js';

const DAY = 86_400_000;
const MINUTE = 60_000;
/** A fixed clock: the windows are measured back from here. */
const NOW = 1_000 * DAY;

let close: (() => Promise<unknown>) | undefined;
afterEach(async () => close?.());

async function setup() {
  const lab = await knowledgeApp();
  close = () => lab.app.close();
  const media = await lab.service('Media', 'https://media.example');
  const other = await lab.service('Other', 'https://other.example');
  const incidentAt = (monitorId: number, ago: number, minutes: number, extra?: object) =>
    lab.incident(monitorId, NOW - ago - minutes * MINUTE, NOW - ago, extra);
  return { ...lab, media, other, incidentAt };
}

describe('knowledge insights', () => {
  it('reports nothing as missing rather than dividing by zero', async () => {
    const { sqlite } = await setup();
    expect(knowledgeSummary(sqlite, { days: 30 }, NOW)).toMatchObject({
      automatic: { resolved: 0, documented: 0 },
      manual: { resolved: 0, documented: 0 },
      recurring: [],
      duration: {
        withRun: { count: 0, meanMs: null },
        withoutRun: { count: 0, meanMs: null },
      },
    });
  });

  it('counts by recovery time inside the window and per monitor', async () => {
    const { sqlite, media, other, incidentAt, call } = await setup();
    const documented = incidentAt(media, DAY, 10);
    incidentAt(media, 2 * DAY, 30);
    incidentAt(media, 30 * DAY, 10);
    incidentAt(media, 30 * DAY + 1, 10);
    incidentAt(other, DAY, 10, { reason: 'no-response', httpStatus: null });
    await call('POST', '/api/knowledge/resolutions', {
      incidentId: documented,
      cause: 'network',
      diagnosis: '',
      solution: 'Fixed the cable',
      prevention: '',
    });
    // An incident recovering exactly at the start of the window belongs to it.
    const month = knowledgeSummary(sqlite, { days: 30 }, NOW);
    expect(month.automatic).toEqual({ resolved: 4, documented: 1 });
    expect(month.recurring).toMatchObject([{ monitorName: 'Media', count: 3, documented: 1 }]);
    expect(knowledgeSummary(sqlite, { days: 7 }, NOW).automatic.resolved).toBe(3);
    expect(knowledgeSummary(sqlite, { days: 90, monitorId: other }, NOW)).toMatchObject({
      automatic: { resolved: 1, documented: 0 },
      recurring: [],
    });
  });

  it('compares durations counting each incident once, with runs started while it was open', async () => {
    const { sqlite, media, incidentAt, call } = await setup();
    const runbook = async (title: string) =>
      (
        await call('POST', '/api/knowledge/runbooks', {
          content: { title, purpose: '', applicability: '', instructions: '', steps: [] },
          monitorIds: [media],
        })
      ).json<{ id: number }>().id;
    const first = await runbook('First');
    const second = await runbook('Second');
    const followed = incidentAt(media, DAY, 10);
    const late = incidentAt(media, 2 * DAY, 30);
    const run = (runbookId: number, incidentId: number, at: number) =>
      startRun(sqlite, { runbookId, incidentId, startKey: randomUUID() }, 'user:x', at);
    run(first, followed, NOW - DAY - MINUTE);
    run(second, followed, NOW - DAY - 2 * MINUTE);
    // Started after recovery: the incident counts as one without a run.
    run(first, late, NOW);
    const summary = knowledgeSummary(sqlite, { days: 30 }, NOW);
    expect(summary.duration).toEqual({
      withRun: { count: 1, meanMs: 10 * MINUTE },
      withoutRun: { count: 1, meanMs: 30 * MINUTE },
    });
    expect(summary.runs).toMatchObject({ total: 3, active: 3 });
    expect(summary.runbookUsage[0]).toMatchObject({ title: 'First', runs: 2 });
  });

  it('lists active runbooks unrevised for 180 days and the newest changes', async () => {
    const { sqlite, call } = await setup();
    await call('POST', '/api/knowledge/runbooks', {
      content: { title: 'Old', purpose: '', applicability: '', instructions: '', steps: [] },
      monitorIds: [],
    });
    const later = Date.now() + 181 * DAY;
    expect(knowledgeSummary(sqlite, { days: 7 }, later).staleRunbooks).toMatchObject([
      { title: 'Old' },
    ]);
    expect(knowledgeSummary(sqlite, { days: 7 }, Date.now()).staleRunbooks).toEqual([]);
    const changes = (await call('GET', '/api/knowledge/changes')).json();
    expect(changes).toMatchObject({ changes: [{ kind: 'runbook', title: 'Old', revision: 1 }] });
    expect((await call('GET', '/api/knowledge/insights?days=14')).statusCode).toBe(400);
  });
});
