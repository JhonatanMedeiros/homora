import { useCallback, useEffect, useRef, useState } from 'react';
import { externalFeedsDisabled } from '@/lib/runtime-mode';
import { fetchReleases, type Release } from './release-feed';

const CHECK_INTERVAL = 6 * 60 * 60 * 1000;
export function useReleaseFeed() {
  const disabled = externalFeedsDisabled();
  const [state, setState] = useState<{
    status: 'loading' | 'ready' | 'error';
    releases: Release[];
    demo: boolean;
  }>(() =>
    disabled
      ? { status: 'ready', releases: [], demo: true }
      : { status: 'loading', releases: [], demo: false },
  );
  const [attempt, setAttempt] = useState(0);
  const requestedAttempt = useRef(attempt);
  const retry = useCallback(() => {
    if (disabled) return;
    setState((previous) => ({ ...previous, status: 'loading' }));
    setAttempt((value) => value + 1);
  }, [disabled]);
  useEffect(() => {
    if (disabled) return;
    const generation = attempt;
    requestedAttempt.current = generation;
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout>;
    let request: AbortController | undefined;
    const current = () =>
      !controller.signal.aborted && Object.is(requestedAttempt.current, generation);
    async function check() {
      request = new AbortController();
      const attemptController = request;
      const timer = setTimeout(() => attemptController.abort(), 8000);
      try {
        const result = await fetchReleases(attemptController.signal);
        if (current()) setState({ status: 'ready', ...result });
      } catch {
        if (current()) setState((previous) => ({ ...previous, status: 'error' }));
      } finally {
        clearTimeout(timer);
      }
      if (current()) timeout = setTimeout(() => void check(), CHECK_INTERVAL);
    }
    void check();
    return () => {
      controller.abort();
      request?.abort();
      clearTimeout(timeout);
    };
  }, [attempt, disabled]);
  return { ...state, retry };
}
