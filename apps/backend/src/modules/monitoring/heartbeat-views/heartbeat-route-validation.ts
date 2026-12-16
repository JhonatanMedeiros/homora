import { errorBody, InputError } from '../../../core/http/index.js';
import { InvalidHeartbeatSchedule } from '../heartbeat-scheduling/index.js';

export const notFound = () => errorBody('heartbeat-not-found');
export const safeSchedule = <T>(work: () => T) => {
  try {
    return work();
  } catch (error) {
    if (error instanceof InvalidHeartbeatSchedule) return null;
    throw error;
  }
};

export function safeHeartbeatInput<T>(work: () => T): T | 'invalid-service' | null {
  try {
    return safeSchedule(work);
  } catch (error) {
    if (error instanceof InputError && error.code === 'invalid-data') return 'invalid-service';
    throw error;
  }
}
