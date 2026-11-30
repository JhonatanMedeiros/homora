import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readDockerContainers, summarizeDockerState } from './docker-state.js';

// Synthetic Engine API entries, shared with the agent's tests so both mappings stay equal.
const fixture = JSON.parse(
  readFileSync(new URL('./docker-state.fixture.json', import.meta.url), 'utf8'),
) as { input: unknown[]; expected: ReturnType<typeof readDockerContainers> };
const { input: dockerListFixture, expected: dockerListExpected } = fixture;

const id = (n: number) => n.toString(16).padStart(64, '0');

describe('Docker container state', () => {
  it('maps the shared fixture without keeping anything outside the contract', () => {
    const snapshot = readDockerContainers(dockerListFixture);
    expect(snapshot).toEqual(dockerListExpected);
    expect(JSON.stringify(snapshot)).not.toContain('secret');
  });

  it('marks malformed and repeated entries as an incomplete reading', () => {
    const valid = { Id: id(1), Names: ['/a'], State: 'running' };
    for (const bad of [null, 'text', {}, { Id: 'short' }, valid]) {
      const snapshot = readDockerContainers([valid, bad]);
      expect(snapshot.containers).toHaveLength(1);
      expect(snapshot.incomplete).toBe(true);
    }
  });

  it('truncates only beyond the limit, after exclusions', () => {
    const list = Array.from({ length: 1001 }, (_, n) => ({ Id: id(n), State: 'exited' }));
    expect(readDockerContainers(list.slice(0, 1000)).truncated).toBe(false);
    expect(readDockerContainers(list)).toMatchObject({ truncated: true, incomplete: false });
    const excluded = { ...list[0], Labels: { 'homora.state': 'false' } };
    expect(readDockerContainers([excluded, ...list.slice(1)]).truncated).toBe(false);
  });

  it('counts only current readings and keeps stopped containers apart from attention', () => {
    const snapshot = readDockerContainers(dockerListFixture);
    const current = summarizeDockerState(snapshot, true, 2);
    expect(current.counts).toMatchObject({
      total: 10,
      states: { running: 5, stopped: 1, paused: 1, dead: 1, restarting: 1, unknown: 1 },
      health: { healthy: 1, unhealthy: 1, starting: 1, none: 1, unreported: 1 },
    });
    expect(current.attention.total).toBe(3);
    expect(current.attention.items.map((item) => item.name)).toEqual(['broken', 'dddddddddddd']);
    expect(current.inactive.items.map((item) => item.name)).toEqual(['paused', 'stopped']);
    expect(summarizeDockerState(snapshot, false, 2).counts).toBeNull();
    expect(summarizeDockerState(null, true, 2)).toMatchObject({
      counts: null,
      attention: { total: 0 },
    });
  });
});
