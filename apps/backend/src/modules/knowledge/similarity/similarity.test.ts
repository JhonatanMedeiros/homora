import { describe, expect, it } from 'vitest';
import {
  matchingFacts,
  rankSimilar,
  type Candidate,
  type IncidentSignature,
} from './similarity.js';

const reference: IncidentSignature = {
  monitorUid: 'media',
  failureClass: 'server-error',
  httpStatus: 502,
  hostKey: 'address:lab.example',
  dependencies: ['storage'],
};
const unrelated: IncidentSignature = {
  monitorUid: 'other',
  failureClass: null,
  httpStatus: null,
  hostKey: null,
  dependencies: [],
};
const candidate = (id: number, fields: Partial<Candidate> = {}): Candidate => ({
  ...unrelated,
  id,
  endedAt: 100,
  ...fields,
});
const ids = (candidates: Candidate[], limit = 5) =>
  rankSimilar(reference, candidates, limit).map(({ candidate: found }) => found.id);

describe('similar incidents', () => {
  it('requires the same monitor or the same failure on shared infrastructure', () => {
    expect(
      ids([
        candidate(1, { monitorUid: 'media' }),
        candidate(2, { failureClass: 'server-error', httpStatus: 502 }),
        candidate(3, { hostKey: 'address:lab.example', dependencies: ['storage'] }),
        candidate(4, { failureClass: 'server-error', hostKey: 'address:lab.example' }),
        candidate(5, { failureClass: 'server-error', dependencies: ['storage'] }),
      ]),
    ).toEqual([1, 4, 5]);
  });

  it('adds the weights and breaks ties by recovery, then id', () => {
    const exact = { monitorUid: 'media', failureClass: 'server-error', httpStatus: 502 };
    expect(
      ids([
        candidate(1, { monitorUid: 'media', endedAt: 900 }),
        candidate(3, exact),
        candidate(2, exact),
        candidate(4, { ...exact, endedAt: 200 }),
        // 25 + 15 + 10 + 10 = 60, above the monitor alone (40) and below the exact match (80).
        candidate(5, {
          failureClass: 'server-error',
          httpStatus: 502,
          hostKey: 'address:lab.example',
          dependencies: ['storage'],
        }),
      ]),
    ).toEqual([4, 2, 3, 5, 1]);
  });

  it('never matches a missing value or the generic reason of a manual report', () => {
    const manual = { ...unrelated, monitorUid: null };
    expect(matchingFacts(manual, manual)).toEqual([]);
    expect(matchingFacts({ ...manual, httpStatus: 502 }, { ...manual, httpStatus: 502 })).toEqual(
      [],
    );
  });

  it('keeps only the best five', () => {
    const many = Array.from({ length: 300 }, (_, index) =>
      candidate(index + 1, { monitorUid: 'media', endedAt: index }),
    );
    expect(ids(many)).toEqual([300, 299, 298, 297, 296]);
    expect(ids([])).toEqual([]);
  });
});
