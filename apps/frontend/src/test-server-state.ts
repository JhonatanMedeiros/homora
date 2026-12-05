import { notifyManager } from '@tanstack/react-query';

/**
 * React Query hands results to components in a `setTimeout(0)` batch. Tests with fake timers
 * advance exactly to a poll, so the test setup hands results over in a microtask instead.
 */
export const notifyInMicrotasks = () => notifyManager.setScheduler(queueMicrotask);
