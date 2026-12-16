import type { HeartbeatInput } from '@homora/contracts';
import {
  InvalidHeartbeatSchedule,
  nextHeartbeatOccurrence,
} from '../heartbeat-scheduling/index.js';

export function checkedHeartbeatNext(schedule: HeartbeatInput['schedule'], now: number) {
  try {
    return nextHeartbeatOccurrence(schedule, now);
  } catch {
    throw new InvalidHeartbeatSchedule();
  }
}

export function previewHeartbeat(
  schedule: HeartbeatInput['schedule'],
  toleranceMs: number,
  now: number,
) {
  let after = now;
  return Array.from({ length: 5 }, () => {
    after = checkedHeartbeatNext(schedule, after);
    return { scheduledAt: after, deadline: after + toleranceMs };
  });
}
