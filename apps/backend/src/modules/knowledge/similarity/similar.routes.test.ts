import { afterEach, describe, expect, it } from 'vitest';
import { knowledgeApp } from '../../../test-support/knowledge-app.js';

const MINUTE = 60_000;
let close: (() => Promise<unknown>) | undefined;
afterEach(async () => close?.());

async function setup() {
  const lab = await knowledgeApp();
  close = () => lab.app.close();
  const solve = async (incidentId: number, solution: string) =>
    (
      await lab.call('POST', '/api/knowledge/resolutions', {
        incidentId,
        cause: 'storage',
        diagnosis: '',
        solution,
        prevention: '',
      })
    ).json<{ id: number }>().id;
  const similar = async (incidentId: number) =>
    (await lab.call('GET', `/api/knowledge/incidents/${incidentId}/similar`)).json<{
      items: { resolutionId: number; matches: string[]; excerpt: string }[];
    }>().items;
  return { ...lab, solve, similar };
}

describe('similar incident route', () => {
  it('finds the earlier 502 of the monitor and leaves out later and unresolved ones', async () => {
    const { service, incident, solve, similar } = await setup();
    const media = await service('Media', 'https://media.example');
    const earlier = incident(media, 1 * MINUTE, 2 * MINUTE);
    const overlapping = incident(media, 3 * MINUTE, 30 * MINUTE);
    const current = incident(media, 10 * MINUTE, null);
    const later = incident(media, 40 * MINUTE, 41 * MINUTE);
    const first = await solve(earlier, 'Remounted the media volume. '.repeat(30));
    await solve(overlapping, 'Still failing when the current one began');
    await solve(later, 'Happened afterwards');
    const items = await similar(current);
    expect(items.map((item) => item.resolutionId)).toEqual([first]);
    expect(items[0]!.matches).toEqual(['monitor', 'failure-class', 'http-status', 'host']);
    expect(items[0]!.excerpt.length).toBeLessThanOrEqual(281);
    // The incident itself is never its own match.
    expect((await similar(earlier)).map((item) => item.resolutionId)).toEqual([]);
  });

  it('matches another monitor on the same host, not one that only fails alike', async () => {
    const { service, incident, solve, similar, call } = await setup();
    const media = await service('Media', 'https://nas.example/media');
    const photos = await service('Photos', 'https://nas.example/photos');
    const elsewhere = await service('Elsewhere', 'https://other.example');
    const neighbour = await solve(incident(photos, MINUTE, 2 * MINUTE), 'Restarted the proxy');
    await solve(incident(elsewhere, MINUTE, 2 * MINUTE), 'Unrelated');
    const current = incident(media, 10 * MINUTE, null);
    expect(await similar(current)).toMatchObject([
      { resolutionId: neighbour, matches: ['failure-class', 'http-status', 'host'] },
    ]);

    // A removed monitor keeps its history, and a new one with its name is not taken for it.
    await call('DELETE', `/api/services/${photos}`);
    const again = await service('Photos', 'https://fresh.example');
    expect(await similar(incident(again, 20 * MINUTE, null))).toEqual([]);
    expect((await similar(current)).map((item) => item.resolutionId)).toEqual([neighbour]);
  });

  it('matches through a shared dependency', async () => {
    const { service, incident, solve, similar, call } = await setup();
    const storage = await service('Storage', 'https://storage.example');
    const media = await service('Media', 'https://media.example');
    const photos = await service('Photos', 'https://photos.example');
    for (const id of [media, photos])
      await call('POST', `/api/services/${id}/dependencies`, { dependsOnId: storage });
    const other = await solve(incident(photos, MINUTE, 2 * MINUTE), 'Freed space');
    expect(await similar(incident(media, 10 * MINUTE, null))).toMatchObject([
      { resolutionId: other, matches: ['failure-class', 'http-status', 'dependency'] },
    ]);
  });

  it('answers not found for an unknown incident', async () => {
    const { call } = await setup();
    const response = await call('GET', '/api/knowledge/incidents/99/similar');
    expect(response.statusCode).toBe(404);
  });
});
