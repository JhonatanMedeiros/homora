import { expect, it } from 'vitest';
import { parseTransfer } from './parser.js';
import { planImport } from './planner.js';

it('warns about an ambiguous linked service rather than guessing on import', () => {
  const parsed = parseTransfer(
    JSON.stringify({
      version: 8,
      groups: [],
      heartbeats: [
        {
          name: 'Job',
          service: { category: 'Lab', url: 'https://example.test/' },
          schedule: { kind: 'interval', intervalMs: 60_000, anchor: 0 },
          toleranceMs: 0,
          maxRuntimeMs: null,
        },
      ],
    }),
  );
  expect(parsed).not.toBeNull();
  const plan = planImport(parsed!, {
    groups: ['Lab'],
    services: [
      { category: 'Lab', name: 'Lab card', url: 'https://example.test/' },
      { category: 'Lab', name: 'Lab card', url: 'https://example.test/' },
    ],
  });
  expect(plan.issues).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ code: 'heartbeat-service-missing', path: 'heartbeats[0].service' }),
    ]),
  );
});
