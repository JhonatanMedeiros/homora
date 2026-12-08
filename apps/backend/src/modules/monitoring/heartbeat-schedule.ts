export class InvalidHeartbeatSchedule extends Error {}

/** A scheduled occurrence and its acceptance window, in UTC milliseconds. */
export type HeartbeatOccurrence = {
  scheduledAt: number;
  acceptsFrom: number;
  deadline: number;
  satisfied: boolean;
};

/**
 * Choose one unsatisfied occurrence in its inclusive acceptance window. When windows overlap,
 * the closest scheduled time wins; equal distances choose the earlier occurrence.
 */
export function selectHeartbeatOccurrence<T extends HeartbeatOccurrence>(
  occurrences: readonly T[],
  receivedAt: number,
): T | undefined {
  let selected: T | undefined;
  for (const occurrence of occurrences) {
    if (
      occurrence.satisfied ||
      receivedAt < occurrence.acceptsFrom ||
      receivedAt > occurrence.deadline
    )
      continue;
    if (
      !selected ||
      Math.abs(receivedAt - occurrence.scheduledAt) < Math.abs(receivedAt - selected.scheduledAt) ||
      (Math.abs(receivedAt - occurrence.scheduledAt) ===
        Math.abs(receivedAt - selected.scheduledAt) &&
        occurrence.scheduledAt < selected.scheduledAt)
    )
      selected = occurrence;
  }
  return selected;
}

/** A deadline is late only after its inclusive endpoint. */
export function heartbeatDeadlinePassed(deadline: number, now: number): boolean {
  return now > deadline;
}

export { nextHeartbeatOccurrence, type HeartbeatSchedule } from '@homora/shared';
