import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchReleases, type Release } from './release-feed';

const CHECK_INTERVAL = 6 * 60 * 60 * 1000;
export function useReleaseFeed() {
  const [state, setState] = useState<{
    status: 'loading' | 'ready' | 'error';
    releases: Release[];
    demo: boolean;
  }>({ status: 'loading', releases: [], demo: false });
  const [attempt, setAttempt] = useState(0);
  const requestedAttempt = useRef(attempt);
  const retry = useCallback(() => {
    setState((previous) => ({ ...previous, status: 'loading' }));
    setAttempt((value) => value + 1);
  }, []);
  useEffect(() => {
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
  }, [attempt]);
  return { ...state, retry };
}
