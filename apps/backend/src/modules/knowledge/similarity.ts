import type { SimilarityMatch } from '@homora/shared';

/** What is known about one incident when comparing; a missing value matches nothing. */
export type IncidentSignature = {
  monitorUid: string | null;
  failureClass: string | null;
  httpStatus: number | null;
  hostKey: string | null;
  dependencies: readonly string[];
};

export type Candidate = IncidentSignature & { id: number; endedAt: number };

const WEIGHTS: Record<SimilarityMatch, number> = {
  monitor: 40,
  'failure-class': 25,
  'http-status': 15,
  host: 10,
  dependency: 10,
};

const same = <T>(a: T | null, b: T | null) => a !== null && a === b;

/** The recorded facts two incidents share, in a fixed order. */
export function matchingFacts(
  reference: IncidentSignature,
  candidate: IncidentSignature,
): SimilarityMatch[] {
  const found: Record<SimilarityMatch, boolean> = {
    monitor: same(reference.monitorUid, candidate.monitorUid),
    'failure-class': same(reference.failureClass, candidate.failureClass),
    // A report typed by a person has no failure class, and its status says nothing either.
    'http-status':
      reference.failureClass !== null &&
      candidate.failureClass !== null &&
      same(reference.httpStatus, candidate.httpStatus),
    host: same(reference.hostKey, candidate.hostKey),
    dependency: candidate.dependencies.some((uid) => reference.dependencies.includes(uid)),
  };
  return (Object.keys(WEIGHTS) as SimilarityMatch[]).filter((match) => found[match]);
}

/** The same monitor, or the same kind of failure on infrastructure the two share. */
export const comparable = (matches: SimilarityMatch[]) =>
  matches.includes('monitor') ||
  (matches.includes('failure-class') &&
    (matches.includes('host') || matches.includes('dependency')));

/**
 * The comparable candidates, best first: by shared facts, then the most recent recovery, then the
 * id so that ties keep one order.
 */
export function rankSimilar<T extends Candidate>(
  reference: IncidentSignature,
  candidates: readonly T[],
  limit: number,
): { candidate: T; matches: SimilarityMatch[] }[] {
  return candidates
    .map((candidate) => {
      const matches = matchingFacts(reference, candidate);
      const score = matches.reduce((total, match) => total + WEIGHTS[match], 0);
      return { candidate, matches, score };
    })
    .filter(({ matches }) => comparable(matches))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.candidate.endedAt - a.candidate.endedAt ||
        a.candidate.id - b.candidate.id,
    )
    .slice(0, limit)
    .map(({ candidate, matches }) => ({ candidate, matches }));
}
