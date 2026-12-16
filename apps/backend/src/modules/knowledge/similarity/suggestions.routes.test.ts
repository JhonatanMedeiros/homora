import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { knowledgeApp } from '../../../test-support/knowledge-app.js';

const MINUTE = 60_000;
let close: (() => Promise<unknown>) | undefined;
afterEach(async () => close?.());

async function setup() {
  const lab = await knowledgeApp();
  close = () => lab.app.close();
  const runbook = async (title: string, monitorIds: number[] = [], sourceResolutionId?: number) =>
    (
      await lab.call('POST', '/api/knowledge/runbooks', {
        content: { title, purpose: '', applicability: '', instructions: '', steps: [] },
        monitorIds,
        ...(sourceResolutionId ? { sourceResolutionId } : {}),
      })
    ).json<{ id: number }>().id;
  const helped = async (runbookId: number, incidentId: number, result = 'helped') => {
    const run = (
      await lab.call('POST', '/api/knowledge/runs', {
        runbookId,
        incidentId,
        startKey: randomUUID(),
      })
    ).json<{ id: number }>();
    await lab.call('PUT', `/api/knowledge/runs/${run.id}/finish`, { result, version: 1 });
  };
  const suggestions = async (incidentId: number) =>
    (await lab.call('GET', `/api/knowledge/incidents/${incidentId}/runbooks`))
      .json<{ items: { runbook: { id: number }; reasons: string[] }[] }>()
      .items.map(({ runbook: found, reasons }) => [found.id, reasons]);
  return { ...lab, runbook, helped, suggestions };
}

describe('runbook suggestions', () => {
  it('suggests linked and previously helpful runbooks once each, with why', async () => {
    const { service, incident, runbook, helped, suggestions } = await setup();
    const media = await service('Media', 'https://media.example');
    const other = await service('Other', 'https://other.example');
    const earlier = incident(media, MINUTE, 2 * MINUTE);
    const unrelated = incident(other, MINUTE, 2 * MINUTE, {
      reason: 'no-response',
      httpStatus: null,
    });
    const linked = await runbook('Linked', [media]);
    const both = await runbook('Both', [media]);
    const manual = await runbook('Helpful');
    const useless = await runbook('Did not help');
    const elsewhere = await runbook('Helped elsewhere');
    await helped(both, earlier);
    await helped(manual, earlier);
    await helped(useless, earlier, 'not-helped');
    await helped(elsewhere, unrelated);
    const current = incident(media, 10 * MINUTE, null);
    expect(await suggestions(current)).toEqual([
      [both, ['linked-monitor', 'helped-before']],
      [linked, ['linked-monitor']],
      [manual, ['helped-before']],
    ]);
  });

  it('keeps where a revision came from until that solution is deleted', async () => {
    const { service, incident, runbook, call } = await setup();
    const media = await service('Media', 'https://media.example');
    const solved = (
      await call('POST', '/api/knowledge/resolutions', {
        incidentId: incident(media, MINUTE, 2 * MINUTE),
        cause: 'storage',
        diagnosis: '',
        solution: 'Remounted the volume',
        prevention: '',
      })
    ).json<{ id: number }>();
    const id = await runbook('From a fix', [media], solved.id);
    const source = async () =>
      (await call('GET', `/api/knowledge/runbooks/${id}/revisions`)).json<{
        revisions: { sourceResolutionId: number | null }[];
      }>().revisions[0]!.sourceResolutionId;
    expect(await source()).toBe(solved.id);
    await call('DELETE', `/api/knowledge/resolutions/${solved.id}`);
    expect(await source()).toBeNull();
  });
});
